const valid = /^[a-zA-Z0-9_-]{10,200}$/;
export const limit = 50;
export const origins = ["https://drive.google.com","https://drive.usercontent.google.com"];

const accountNumber = /^(?:0|[1-9]\d?)$/;

export function parseLinks(input, selected="") {
  const files = new Map();
  let invalid = 0, repeats = 0, conflict = false;
  for (const token of input.trim().split(/[\s,;]+/).filter(Boolean)) {
    try {
      const url = new URL(token);
      if (url.origin !== origins[0] || url.username || url.password) throw Error();
      const matched = url.pathname.match(/^\/file\/(?:u\/(\d+)\/)?d\/([\w-]+)(?:\/(?:view|preview|edit)?)?\/?$/);
      const id = matched?.[2] || (/^\/(?:open|uc|download)$/.test(url.pathname) && url.searchParams.get("id"));
      const key = url.searchParams.get("resourcekey");
      if (!id || !valid.test(id) || (key && !/^[\w-]{1,250}$/.test(key))) throw Error();
      const accounts = new Set(url.searchParams.getAll("authuser"));
      if (matched?.[1]) accounts.add(matched[1]);
      if (!selected && accounts.size>1) conflict=true;
      const account = selected || accounts.values().next().value;
      if (account !== undefined && !accountNumber.test(account)) throw Error();
      if (files.has(id)) {
        repeats++;
        const prior = files.get(id);
        if (account && prior.account && account !== prior.account) conflict=true;
        if (account) prior.account = account;
        if (key) prior.key = key;
      } else files.set(id, {id, key, account});
    } catch { invalid++; }
  }
  return {files: [...files.values()], invalid, repeats, conflict};
}

export function driveUrl(file, download=false) {
  const url = new URL(download ? "/uc" : "/file/d/"+file.id+"/view", origins[0]);
  if (download) url.search = new URLSearchParams({export:"download",id:file.id});
  if (file.key) url.searchParams.set("resourcekey", file.key);
  if (file.account) url.searchParams.set("authuser", file.account);
  return url.href;
}

export class Notice extends Error {}
export class Warning extends Notice {
  constructor(url) {
    super("Drive không thể quét vi-rút cho tệp lớn. Chỉ tải nếu bạn tin nguồn.");
    this.url = url;
  }
}

// Accept only a standard, same-file Google Drive large-file confirmation.
export function confirmation(html, file) {
  const dom = new DOMParser().parseFromString(html,"text/html");
  const form = dom.querySelector("form#download-form");
  if (!form || form.method !== "get" ||
      form.getAttribute("action") !== origins[1]+"/download" ||
      !dom.querySelector(".uc-warning-caption, .uc-warning-subcaption") ||
      !/virus|vi-rút|vi rút/i.test(dom.body.textContent)) return null;
  const url = new URL(origins[1]+"/download");
  for (const el of form.querySelectorAll('input[type="hidden"]')) {
    if (["id","export","confirm","uuid","resourcekey","authuser"].includes(el.name)
        && /^[\w-]{1,350}$/.test(el.value)) url.searchParams.set(el.name,el.value);
  }
  const p = url.searchParams;
  if (p.get("id") !== file.id || p.get("export") !== "download" || !p.has("confirm")) return null;
  if (file.key) p.set("resourcekey",file.key);
  if (file.account) {
    if (p.has("authuser") && p.get("authuser") !== file.account)
      throw new Notice("Tài khoản trên trang xác nhận khác tài khoản đã chọn. Hãy kiểm tra lại trên Drive.");
    p.set("authuser",file.account);
  }
  return url.href;
}

export function fileName(header, id, mime) {
  let raw = header?.match(/filename\s*=\s*(?:"([^"]*)"|([^;]+))/i);
  let name = raw?.[1] || raw?.[2] || id;
  const utf = header?.match(/filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i);
  if (utf) try { name=decodeURIComponent(utf[1].trim()); } catch {}
  const types = {"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov","video/x-matroska":"mkv",
    "video/mpeg":"mpeg","video/x-msvideo":"avi","video/x-ms-wmv":"wmv","video/mp2t":"ts",
    "video/x-flv":"flv","video/ogg":"ogv","video/3gpp":"3gp"};
  name = name.normalize("NFC").replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,"_")
    .trim().replace(/^[. ]+|[. ]+$/g,"");
  const ext = name.match(/\.(mp4|m4v|mov|webm|mkv|avi|wmv|3gp|flv|ogv|ts|mts|m2ts|mpg|mpeg)$/i)?.[1];
  if (!ext && !types[mime]) throw new Notice("Drive không trả về tệp video được hỗ trợ.");
  let stem = (ext ? name.slice(0,-ext.length-1) : name) || id;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stem)) stem = "_"+stem;
  return Array.from(stem).slice(0,70).join("")+"."+(ext || types[mime]);
}

export function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return "—";
  const i = Math.min(4,Math.floor(Math.log2(Math.max(n,1))/10));
  return (n / 1024**i).toLocaleString("vi-VN",{maximumFractionDigits:1})+" "+["B","KB","MB","GB","TB"][i];
}

const reserved = new Set();
async function reserve(folder, name) {
  const dot = name.lastIndexOf(".");
  for (let i=0; i<10000; i++) {
    const filename = !i ? name : name.slice(0,dot)+" ("+i+")"+name.slice(dot);
    const tag = filename.toLowerCase();
    if (reserved.has(tag)) continue;
    reserved.add(tag);
    try {
      try { await folder.getFileHandle(filename); }
      catch (error) {
        if (error.name === "NotFoundError") {
          const handle = await folder.getFileHandle(filename, {create:true});
          if (!(await handle.getFile()).size) return {handle, filename};
        } else if (error.name !== "TypeMismatchError") throw error;
      }
    } finally { reserved.delete(tag); }
  }
  throw new Notice("Quá nhiều tệp trùng tên.");
}

async function readSmallText(stream) {
  const data = [];
  let size = 0;
  const reader = stream.getReader();
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.length;
      if (size>262144) return "";
      data.push(value);
    }
    return await new Blob(data).text();
  } finally { await reader.cancel().catch(()=>{}); }
}

async function forbidden(response) {
  const fallback = "Drive từ chối tải (403). Mở tệp để kiểm tra tài khoản và quyền tải.";
  if (!response.body || !response.headers.get("content-type")?.includes("application/json")) return fallback;
  const body = await readSmallText(response.body);
  let error;
  try { error = JSON.parse(body)?.error; } catch { return fallback; }
  const reasons = Array.isArray(error?.errors) ? error.errors.map(item=>item?.reason) : [];
  if (reasons.some(r=>["downloadQuotaExceeded","rateLimitExceeded","userRateLimitExceeded"].includes(r)))
    return "Drive đã giới hạn lượt tải. Hãy thử lại sau.";
  if (reasons.includes("insufficientFilePermissions"))
    return null; // signal: try stream fallback
  return fallback;
}

// Get the highest-quality streaming URL for a view-only file
async function getStreamUrl(file, signal) {
  const p = new URLSearchParams({docid: file.id});
  if (file.account) p.set("authuser", file.account);
  if (file.key) p.set("resourcekey", file.key);
  const r = await fetch(origins[0]+"/get_video_info?"+p, {credentials:"include", signal, cache:"no-store"});
  if (r.status===401||r.status===403)
    throw new Notice("Tài khoản không có quyền xem tệp này trên Drive.");
  if (!r.ok)
    throw new Notice("Không lấy được thông tin stream (HTTP "+r.status+"). Kiểm tra mạng và thử lại.");
  const text = await r.text();
  const params = new URLSearchParams(text);
  if (params.get("status")==="fail") {
    const reason = params.get("reason")||"";
    if (/quota|too many/i.test(reason)) throw new Notice("Drive giới hạn lượt xem. Hãy thử lại sau.");
    throw new Notice(reason || "Tệp không hỗ trợ stream. Hãy liên hệ chủ tệp để bật quyền tải.");
  }
  for (const key of ["url_encoded_fmt_stream_map","adaptive_fmts"]) {
    const raw = params.get(key);
    if (!raw) continue;
    const streams = [];
    for (const item of raw.split(",")) {
      try {
        const sp = new URLSearchParams(item);
        const url = sp.get("url");
        if (!url) continue;
        if (key==="adaptive_fmts") {
          const type = (sp.get("type")||"").split(";")[0].toLowerCase();
          if (!type.startsWith("video/")) continue;
        }
        streams.push({url, itag: parseInt(sp.get("itag")||"0")});
      } catch {}
    }
    if (!streams.length) continue;
    const pref = [37,22,59,18]; // 1080p, 720p, 480p, 360p
    streams.sort((a,b)=>{const ai=pref.indexOf(a.itag),bi=pref.indexOf(b.itag);return(ai<0?999:ai)-(bi<0?999:bi);});
    return streams[0].url;
  }
  throw new Notice("Không tìm thấy stream video. Tệp có thể chưa được xử lý xong trên Drive.");
}

// Core download implementation — isStream=true bypasses Drive-only origin checks
async function _download(file, folder, signal, update, url, isStream, approvedUrl) {
  const knownOrigin = origins.some(o=>url.startsWith(o));
  const response = await fetch(url, {
    credentials: knownOrigin ? "include" : "omit",
    signal, cache:"no-store", referrerPolicy:"no-referrer"
  });
  let reader, output, entry, success=false;
  try {
    if (response.status===401) throw new Notice("Hãy mở Drive và đăng nhập lại đúng tài khoản Google.");
    if (response.status===403) {
      const msg = await forbidden(response);
      if (msg===null && !isStream) {
        const streamUrl = await getStreamUrl(file, signal);
        return await _download(file, folder, signal, update, streamUrl, true, null);
      }
      throw new Notice(msg || "Drive từ chối tải (403). Mở tệp để kiểm tra tài khoản và quyền tải.");
    }
    if (response.status===404) throw new Notice("Không tìm thấy tệp. Kiểm tra link và quyền xem của tài khoản.");
    if (response.status===429) throw new Notice("Drive giới hạn lượt tải. Thử lại sau.");
    if (response.status!==200||!response.body) throw new Notice("Drive trả về HTTP "+response.status+".");
    if (!isStream && !origins.includes(new URL(response.url).origin)) throw new Notice("Mở Drive để kiểm tra đăng nhập.");
    const h = response.headers, mime=(h.get("content-type")||"").split(";")[0].trim().toLowerCase();
    if (mime==="text/html") {
      const html = await readSmallText(response.body);
      const target = !approvedUrl && !isStream && confirmation(html,file);
      if (target) throw new Warning(target);
      if (/too many users have viewed or downloaded|download quota (?:has been )?exceeded|quá nhiều người dùng đã xem hoặc tải/i.test(html))
        throw new Notice("Drive đã giới hạn lượt tải. Hãy thử lại sau.");
      if (/<title[^>]*>\s*(?:sign in|đăng nhập)\b/i.test(html))
        throw new Notice("Hãy mở Drive và đăng nhập lại đúng tài khoản Google.");
      throw new Notice("Drive chưa trả video. Mở link để kiểm tra quyền tải hoặc xác nhận.");
    }
    if (!mime.startsWith("video/") && mime!=="application/octet-stream")
      throw new Notice("Drive chưa trả video. Mở link để kiểm tra quyền tải hoặc xác nhận.");
    const name=fileName(h.get("content-disposition"),file.id,mime);
    const length = h.has("content-encoding") ? 0 : Number(h.get("content-length"))||0;
    reader=response.body.getReader();
    let received=0;
    const head=[];
    while (received<64) {
      const {done,value}=await reader.read();
      if (done) break;
      head.push(value);
      received+=value.length;
    }
    const prefix=new Uint8Array(await new Blob(head).slice(0,128).arrayBuffer());
    const signature=new TextDecoder().decode(prefix).trimStart();
    if (received<12||/^[<{\[]/.test(signature)||/^(MZ|PK\x03\x04|%PDF-)/.test(signature))
      throw new Notice("Nội dung trả về không phải video.");
    signal.throwIfAborted();
    entry=await reserve(folder,name);
    output=await entry.handle.createWritable({mode:"exclusive"});
    for (const part of head) await output.write(part);
    update(entry.filename,received,length);
    while (true) {
      signal.throwIfAborted();
      const {done,value}=await reader.read();
      if (done) break;
      await output.write(value);
      received+=value.length;
      update(entry.filename,received,length);
    }
    signal.throwIfAborted();
    if (length && received!==length) throw new Notice("Tệp tải chưa đủ. Hãy thử lại.");
    await output.close();
    success=true;
    return {name:entry.filename,size:received};
  } finally {
    if (!success) {
      await (reader||response.body)?.cancel().catch(()=>{});
      if (output) await output.abort().catch(()=>{});
      if (entry) try {
        if (!(await entry.handle.getFile()).size) await folder.removeEntry(entry.filename);
      } catch {}
    }
  }
}

export async function download(file, folder, signal, update, approvedUrl=null) {
  const url = approvedUrl || driveUrl(file,true);
  if (!origins.includes(new URL(url).origin)) throw new Notice("Địa chỉ không hợp lệ.");
  return _download(file, folder, signal, update, url, false, approvedUrl);
}
