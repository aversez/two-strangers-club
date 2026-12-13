const CODE = /^[a-f0-9]{32}$/i;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function trustedUrl(input: string, origin?: string) {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.origin === "https://twostrangers.club" || url.origin === "https://www.twostrangers.club" || url.origin === origin ? url : null;
  } catch { return null; }
}
export function parseInviteCode(input:string,origin?:string):string|null {
  const value=input.trim();
  if(CODE.test(value)) return value.toLowerCase();
  const url=trustedUrl(value,origin);
  if(!url || url.pathname!=="/auth" || url.searchParams.get("mode")!=="signup") return null;
  const code=url.hash.match(/^#invite=([a-f0-9]{32})$/i)?.[1];
  return code?.toLowerCase() ?? null;
}
export function parseProfileCode(input:string,origin?:string):string|null {
  const value=input.trim();
  const code=value.match(/^TSP1\.([a-f0-9-]+)$/i)?.[1];
  if(code && UUID.test(code)) return code.toLowerCase();
  const url=trustedUrl(value,origin);
  const id=url?.pathname.match(/^\/members\/([a-f0-9-]+)$/i)?.[1];
  return id && UUID.test(id) && !url?.search && !url?.hash ? id.toLowerCase() : null;
}
export function invitationLink(origin:string,code:string) {
  if(!CODE.test(code)) throw Error("INVALID");
  return origin+"/auth?mode=signup#invite="+code.toLowerCase();
}
export function maskRecipient(email:string) {
  const [name,domain]=email.split("@");
  return (name?.slice(0,2)||"*")+"***@"+(domain||"***");
}
