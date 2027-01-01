/** Never return to external URLs or carry authentication tokens in the destination. */
export function safeReturnPath(value: string | null | undefined): string | null {
  if(value&&/^\/reuniao\/jf[a-f0-9]{64}$/.test(value))return value;
  if (!value || !/^\/(?:app(?:\/|$)|backoffice(?:\/|$)|home(?:\/|$)|candidato(?:\/|$))/.test(value) || /[\\\u0000-\u001f%]/.test(value)) return null;
  return value.split(/[?#]/)[0];
}
