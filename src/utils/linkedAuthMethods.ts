/** Account-authentication helpers used by settings and re-authentication flows (#650, #651). */

export type LinkedAuthMethod = 'password' | 'google';

export interface LinkedAuthMethodsSource {
  authProvider?: 'email' | 'google' | null;
  linkedAuthMethods?: readonly LinkedAuthMethod[] | null;
}

/** Return the methods the server has explicitly linked, plus the legacy provider field. */
export function getLinkedAuthMethods(source: LinkedAuthMethodsSource): LinkedAuthMethod[] {
  const methods: LinkedAuthMethod[] = [];
  for (const method of source.linkedAuthMethods ?? []) {
    if (!methods.includes(method)) methods.push(method);
  }

  const providerMethod: LinkedAuthMethod | undefined =
    source.authProvider === 'email'
      ? 'password'
      : source.authProvider === 'google'
        ? 'google'
        : undefined;
  if (providerMethod && !methods.includes(providerMethod)) methods.push(providerMethod);
  return methods;
}

/** List safe alternatives without inventing a provider the account has not linked. */
export function getAlternateAuthMethods(
  source: LinkedAuthMethodsSource,
  current: LinkedAuthMethod,
): LinkedAuthMethod[] {
  return getLinkedAuthMethods(source).filter((method) => method !== current);
}
