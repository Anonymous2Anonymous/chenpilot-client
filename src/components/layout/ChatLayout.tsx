"use client";

import React, { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store";
import { logout } from "@/store/slices/authSlice";
import {
  startNewChat,
  loadChatHistory,
  loadConversationsLocally,
deleteConversation,
  restoreConversation,
  setCurrentConversation,
} from "@/store/slices/chatSlice";
import { RecentlyDeletedConversations } from "@/components/chat/RecentlyDeletedConversations";
import {
  listRecentlyDeleted,
  purgeRecentlyDeleted,
  type RecentlyDeletedConversation,
} from "@/utils/recentlyDeleted";
import { ConversationManager } from "@/components/chat/ConversationManager";
import { ConversationExportMenu } from "@/components/chat/ConversationExportMenu";
import { DeleteConversationDialog } from "@/components/chat/DeleteConversationDialog";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import toast from "react-hot-toast";
import { X, Menu, PanelLeft, Plus, Bell } from "lucide-react";
import { cn } from "@/utils/cn";
import Image from "next/image";
import { toggleNotificationHistory } from "@/store/slices/uiSlice";

interface ChatLayoutProps {
  children: React.ReactNode;
}

export function ChatLayout({ children }: ChatLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountSwitchConfirmationOpen, setAccountSwitchConfirmationOpen] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  // Conversation awaiting delete confirmation (#269)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  // Conversations that can still be restored (#673)
  const [recentlyDeleted, setRecentlyDeleted] = useState<RecentlyDeletedConversation[]>([]);
  const refreshRecentlyDeleted = React.useCallback(() => setRecentlyDeleted(listRecentlyDeleted()), []);
  useEffect(() => {
    refreshRecentlyDeleted();
  }, [refreshRecentlyDeleted]);

  // Prevent background scroll and horizontal overflow when mobile sidebar drawer is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.classList.add("sidebar-open");
    } else {
      document.body.classList.remove("sidebar-open");
    }
    return () => {
      document.body.classList.remove("sidebar-open");
    };
  }, [sidebarOpen]);

  // Close mobile drawer on route changes
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  // ── Search ──
  const search = useChatSearch();
  const { isSearchOpen, openSearch, closeSearch, searchInputRef } = search;

  // Ctrl/Cmd+F – intercept only when focus is inside the chat route.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        // Only hijack the shortcut on the chat page.
        if (pathname?.startsWith('/chat')) {
          e.preventDefault();
          if (isSearchOpen) {
            searchInputRef.current?.focus();
          } else {
            openSearch();
          }
        }
      }
      if (e.key === 'Escape' && isSearchOpen) {
        closeSearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pathname, isSearchOpen, openSearch, closeSearch, searchInputRef]);

  // Get chat history from Redux store
  const { chatHistory, currentConversation, conversations, messages } = useAppSelector(
    (state) => state.chat,
  );
  const notifications = useAppSelector((state) => state.ui.notifications) || [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Convert chat history object to array for display
  const chatHistoryList = React.useMemo(() => {
    return conversations
      .map((conversation) => {
        const messages = chatHistory[conversation.id] || conversation.messages || [];
        const lastMessage = messages[messages.length - 1];
        return {
          id: conversation.id,
          title: conversation.title?.trim() || "New Chat",
          lastMessage:
            typeof lastMessage?.content === "string" ? lastMessage.content : "",
          timestamp: lastMessage?.timestamp || conversation.updatedAt,
          messageCount: conversation.messageCount || messages.length,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 10); // Show last 10 conversations
  }, [chatHistory, conversations]);

  const navItems = [
    { name: "Chat", href: "/chat" },
    { name: "Dashboard", href: "/dashboard" },
    { name: "Contacts", href: "/contacts" },
    { name: "Settings", href: "/settings" },
  ];

  const isNavItemActive = (href: string) => pathname.startsWith(href);

  const profileMenuItems = navItems.filter((item) => item.href !== "/chat");

  const handleNewChat = () => {
    dispatch(startNewChat());
    toast.success("Starting new chat...");
    router.push("/chat");
    setSidebarOpen(false);
  };

  const handleLoadChat = (conversationId: string) => {
    const conversation = conversations.find((item) => item.id === conversationId);
    dispatch(loadChatHistory(conversationId));
    if (conversation) dispatch(setCurrentConversation(conversation));
    router.push(`/chat/${encodeURIComponent(conversationId)}`);
    setSidebarOpen(false);
  };

const handleDeleteChat = (conversationId: string, event?: React.MouseEvent) => {
  event?.stopPropagation();
  const conversation = conversations.find((item) => item.id === conversationId);
  setPendingDelete({ id: conversationId, title: conversation?.title ?? "This conversation" });
};

// Confirmed: cancel in-flight requests, drop late responses, then remove (#269)
const confirmDeleteChat = async (conversationId: string) => {
  const wasOpen = currentConversation?.id === conversationId;
  setPendingDelete(null);
  await dispatch(deleteConversation(conversationId));
  refreshRecentlyDeleted();
  toast.success(
    (t) => (
      <span className="flex items-center gap-3">
        Chat deleted
        <button
          type="button"
          className="text-sm font-medium text-purple-600 underline"
          onClick={() => {
            toast.dismiss(t.id);
            void handleRestoreChat(conversationId);
          }}
        >
          Undo
        </button>
      </span>
    ),
    { duration: 8000 },
  );
  if (wasOpen) router.push("/chat");
};

// Restore a conversation removed within the retention window (#673)
const handleRestoreChat = async (conversationId: string) => {
  try {
    await dispatch(restoreConversation(conversationId)).unwrap();
    toast.success("Chat restored");
  } catch (error: unknown) {
    toast.error(typeof error === "string" ? error : "This conversation can no longer be restored.");
  } finally {
    refreshRecentlyDeleted();
  }
};

const handlePurgeChat = (conversationId: string) => {
  purgeRecentlyDeleted(conversationId);
  refreshRecentlyDeleted();
};
  const handleNavigation = (href: string) => {
    router.push(href);
    setSidebarOpen(false);
    setProfileMenuOpen(false);
  };

  const handleLogout = () => {
    setAccountSwitchConfirmationOpen(true);
  };

  const confirmAccountSwitch = async () => {
    if (isSwitchingAccount) return;
    setIsSwitchingAccount(true);
    try {
      await dispatch(logout()).unwrap();
      toast.success("Signed out. You can now sign in to another account.");
      router.push("/auth/login");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error || "Logout failed");
      toast.error(errorMessage);
    } finally {
      setIsSwitchingAccount(false);
      setAccountSwitchConfirmationOpen(false);
    }
  };

  // Load conversations from localStorage on component mount
  React.useEffect(() => {
    dispatch(loadConversationsLocally());
  }, [dispatch]);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <div
      data-testid="chat-layout-root"
      className="h-screen flex flex-col lg:flex-row bg-gray-50 dark:bg-gray-900 overflow-x-hidden"
    >
      {/* Mobile header with menu button */}
      <div
        data-testid="mobile-header"
        className="lg:hidden shrink-0 flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
      >
        <button
          id="mobile-menu-button"
          data-testid="mobile-menu-button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-colors"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Image
              src="/chenpilot.png"
              alt="ChenPilot Logo"
              width={24}
              height={24}
              className="rounded-full object-cover"
            />
          </div>
          <h1
            className="text-lg font-thin text-gray-900 dark:text-white"
            style={{ fontFamily: "Manrope" }}
          >
            ChenPilot
          </h1>
        </div>
        <button
          data-testid="mobile-notifications-button"
          onClick={() => dispatch(toggleNotificationHistory())}
          aria-label="View notification history"
          className="relative p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span
              data-testid="unread-notifications-badge"
              className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-purple-600 text-[10px] font-bold text-white"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          data-testid="sidebar-overlay"
          className="fixed inset-0 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="absolute inset-0 bg-gray-600 bg-opacity-75" />
        </div>
      )}

      {/* Sidebar */}
      <nav
        data-testid="sidebar-navigation"
        aria-label="Sidebar navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-[#2D1B69] shadow-lg transform transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 max-w-[85vw] sm:max-w-none",
          sidebarOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full lg:visible",
          sidebarCollapsed ? "w-16" : "w-72",
        )}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between h-16 px-4 border-b border-gray-700">
            <div className="flex items-center space-x-2">
              {sidebarCollapsed ? (
                <button
                  data-testid="expand-sidebar-button"
                  onClick={toggleSidebar}
                  className="flex items-center hover:opacity-80 transition-opacity"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <Menu className="h-6 w-6 text-[#C4B5FD]" />
                </button>
              ) : (
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <Image
                      src="/chenpilot.png"
                      alt="ChenPilot Logo"
                      width={32}
                      height={32}
                      className="rounded-full object-cover"
                    />
                  </div>
                  <span
                    className="text-xl font-thin text-[#C4B5FD] tracking-tight"
                    style={{ fontFamily: "Manrope" }}
                  >
                    ChenPilot
                  </span>
                </div>
              )}
            </div>

            {!sidebarCollapsed && (
              <div className="flex items-center space-x-1">
                <button
                  data-testid="collapse-sidebar-button"
                  onClick={toggleSidebar}
                  className="hidden lg:flex p-2 text-[#C4B5FD] hover:bg-gray-800/50 rounded transition-colors"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeft className="h-6 w-6" />
                </button>
                <Button
                  data-testid="close-sidebar-button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSidebarOpen(false);
                    document.getElementById("mobile-menu-button")?.focus();
                  }}
                  className="lg:hidden text-gray-400 hover:text-white"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {!sidebarCollapsed && (
              <div className="absolute top-4 right-4 flex items-center space-x-1">
                <button
                  data-testid="desktop-notifications-button"
                  onClick={() => dispatch(toggleNotificationHistory())}
                  aria-label="View notification history"
                  className="relative p-2 text-[#C4B5FD] hover:bg-gray-800/50 rounded transition-colors"
                  title="Notification history"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span
                      data-testid="desktop-unread-badge"
                      className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-purple-500 text-[9px] font-bold text-white"
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={toggleSidebar}
                  className="p-2 text-[#C4B5FD] hover:bg-gray-800/50 rounded transition-colors"
                  title="Collapse sidebar"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            )}
          </div>

          {/* New Chat Button */}
          <div className="shrink-0 px-4 py-4">
            <Button
              data-testid="new-chat-button"
              onClick={handleNewChat}
              aria-current={isNavItemActive("/chat") ? "page" : undefined}
              className={cn(
                "w-full font-medium py-3 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl",
                isNavItemActive("/chat")
                  ? "bg-purple-500 hover:bg-purple-500 text-white shadow-purple-500/30"
                  : "bg-[#7C3AED] hover:bg-[#6D28D9] text-white",
                sidebarCollapsed ? "px-3" : "px-4",
              )}
            >
              {sidebarCollapsed ? (
                <Plus className="h-5 w-5" />
              ) : (
                <span>New Chat</span>
              )}
            </Button>
          </div>

          {/* Export the active conversation (#96) */}
          {!sidebarCollapsed && (
            <div className="shrink-0 px-4 pb-3">
              <ConversationExportMenu
                messages={messages}
                conversationId={currentConversation?.id}
                title={currentConversation?.title}
              />
            </div>
          )}

          {/* Chat History */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4">
            {!sidebarCollapsed && (
              <ConversationManager
                onDeleteConversation={(conv) => handleDeleteChat(conv.id)}
                onSelectConversation={(conv) => {
                  dispatch(loadChatHistory(conv.id));
                  dispatch(setCurrentConversation(conv));
                  router.push(`/chat/${encodeURIComponent(conv.id)}`);
                  setSidebarOpen(false);
                }}
              />
            )}
            {!sidebarCollapsed && (
              <RecentlyDeletedConversations
                entries={recentlyDeleted}
                onRestore={(id) => void handleRestoreChat(id)}
                onPurge={handlePurgeChat}
              />
            )}
            {sidebarCollapsed && (
              <ul aria-label="Recent conversations" className="space-y-1">
                {chatHistoryList.slice(0, 5).map((chat) => (
                  <li key={chat.id}>
                    <button
                      onClick={() => handleLoadChat(chat.id)}
                      aria-label={chat.title}
                      aria-current={currentConversation?.id === chat.id ? "page" : undefined}
                      className="w-full p-1 rounded-lg hover:bg-gray-800/30 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
                      title={typeof chat.title === "string" ? chat.title : "Chat"}
                    >
                      <div className="w-full h-8 bg-gray-700/30 rounded flex items-center justify-center text-xs text-gray-400">
                        •
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Profile Section */}
          <div className="shrink-0 border-t border-gray-700 p-4">
            <div className="relative">
              <button
                data-testid="profile-menu-button"
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className={cn(
                  "w-full flex items-center rounded-xl hover:bg-gray-800/50 transition-all duration-200",
                  sidebarCollapsed
                    ? "justify-center p-2"
                    : "justify-between p-3",
                )}
                title={sidebarCollapsed ? user?.name || user?.email : undefined}
                aria-expanded={profileMenuOpen}
                aria-label="User profile menu"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {(user?.name || user?.email || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  </div>
                  {!sidebarCollapsed && (
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-medium text-white truncate">
                        {user?.name || "Test User"}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {user?.email || "test@example.com"}
                      </p>
                    </div>
                  )}
                </div>
                {!sidebarCollapsed &&
                  (profileMenuOpen ? (
                    <span className="text-gray-400">^</span>
                  ) : (
                    <span className="text-gray-400">v</span>
                  ))}
              </button>

{/* Profile Menu Dropdown */}
{profileMenuOpen && !sidebarCollapsed && (
  <div className="absolute bottom-full left-0 right-0 mb-2 bg-gray-800/95 backdrop-blur-sm rounded-xl shadow-2xl border border-gray-700 overflow-hidden">
    {profileMenuItems.map((item) => {
      const active = isNavItemActive(item.href);

      return (
        <button
          key={item.name}
          onClick={() => handleNavigation(item.href)}
          aria-current={active ? "page" : undefined}
          className={cn(
            "w-full flex items-center space-x-3 px-4 py-3 text-sm transition-all duration-200",
            active
              ? "bg-purple-700/40 text-white font-medium border-l-2 border-purple-400"
              : "text-gray-200 hover:bg-gray-700/50",
          )}
        >
          <span>{item.name}</span>
        </button>
      );
    })}

    <div className="border-t border-gray-700">
      <button
        onClick={handleLogout}
        className="w-full flex items-center space-x-3 px-4 py-3 text-sm text-red-400 hover:bg-red-900/20 transition-all duration-200"
      >
        {/* Preserve the existing logout button contents here */}
      </button>
    </div>
  </div>
)}
                      >
                        <span>Sign Out</span>
                      </button>
                    );
                  })}
                  <div className="border-t border-gray-700">
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-sm text-gray-200">Theme</span>
                      <ThemeToggle />
                    </div>
                  </div>
                  <div className="border-t border-gray-700">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center space-x-3 px-4 py-3 text-sm text-red-400 hover:bg-red-900/20 transition-all duration-200"
                    >
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <div className="min-h-0 flex-1 flex flex-col overflow-hidden">
        {/* Page content */}
        <main
          id="main-content"
          tabIndex={-1}
          aria-label="Main content"
          className="flex-1 overflow-hidden"
        >
          {children}
        </main>
      </div>
      <DeleteConversationDialog
        conversation={pendingDelete}
        onConfirm={confirmDeleteChat}
        onCancel={() => setPendingDelete(null)}
      />
      {accountSwitchConfirmationOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSwitchingAccount) {
              setAccountSwitchConfirmationOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-switch-title"
            className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-900 p-6 text-white shadow-xl"
          >
            <h2 id="account-switch-title" className="mb-3 text-lg font-semibold">
              Switch signed-in account?
            </h2>
            <p className="text-sm text-gray-300">Active profile: {user?.name || "Unknown"} ({user?.email || "unknown account"})</p>
            <p className="mt-1 break-all font-mono text-xs text-gray-400">
              Wallet: {user?.publicKey ? `${user.publicKey.slice(0, 8)}...${user.publicKey.slice(-5)}` : "Unavailable"}
            </p>
            <p className="mt-3 text-sm text-gray-400">
              Switching signs out this profile and clears its saved app data on this device. It does not transfer funds or change the wallet on-chain.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="ghost"
                disabled={isSwitchingAccount}
                onClick={() => setAccountSwitchConfirmationOpen(false)}
              >
                Stay signed in
              </Button>
              <Button
                variant="primary"
                disabled={isSwitchingAccount}
                onClick={() => void confirmAccountSwitch()}
              >
                {isSwitchingAccount ? "Signing out..." : "Sign out and switch"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
