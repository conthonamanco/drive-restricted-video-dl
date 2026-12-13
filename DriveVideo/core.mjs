const valid = /^[a-zA-Z0-9_-]{10,200}$/;
export const limit = 50;
export const origins = ["https://drive.google.com","https://drive.usercontent.google.com"];

export function parseLinks(input) {
  const files = new Map();
  let invalid = 0, repeats = 0;
  for (const token of input.trim().split(/[\s,;]+/).filter(Boolean)) {
    try {
      const url = new URL(token);
      if (url.origin !== origins[0] || url.username || url.password) throw Error();
      const matched = url.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([\w-]+)(?:\/(?:view|preview|edit)?)?\/?$/);
      const id = matched?.[1] || (/^\/(?:open|uc|download)$/.test(url.pathname) && url.searchParams.get("id"));
      const key = url.searchParams.get("resourcekey");
      if (!id || !valid.test(id) || (key && !/^[\w-]{1,250}$/.test(key))) throw Error();
      if (files.has(id)) {
        repeats++;
        if (key) files.get(id).key = key;
      } else files.set(id, {id, key});
    } catch { invalid++; }
  }
  return {files: [...files.values()], invalid, repeats};
}

export function driveUrl(file, download=false) {
  const url = new URL(download ? "/uc" : "/file/d/"+file.id+"/view", origins[0]);
  if (download) url.search = new URLSearchParams({export:"download",id:file.id});
  if (file.key) url.searchParams.set("resourcekey", file.key);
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

async function readWarning(stream) {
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

export async function download(file, folder, signal, update, approvedUrl=null) {
  const url = approvedUrl || driveUrl(file,true);
  if (!origins.includes(new URL(url).origin)) throw new Notice("Địa chỉ không hợp lệ.");
  const response = await fetch(url,{credentials:"include", signal, cache:"no-store", referrerPolicy:"no-referrer"});
  let reader, output, entry, success=false;
  try {
    if ([401,403,404].includes(response.status))
      throw new Notice("Kiểm tra tài khoản, đường dẫn và quyền tải trên Drive.");
    if (response.status === 429) throw new Notice("Drive giới hạn lượt tải. Thử lại sau.");
    if (response.status !== 200 || !response.body) throw new Notice("Drive trả về HTTP "+response.status+".");
    if (!origins.includes(new URL(response.url).origin)) throw new Notice("Mở Drive để kiểm tra đăng nhập.");
    const h = response.headers, mime=(h.get("content-type")||"").split(";")[0].trim().toLowerCase();
    if (mime === "text/html" && !approvedUrl) {
      const target = confirmation(await readWarning(response.body),file);
      if (target) throw new Warning(target);
    }
    if (!mime.startsWith("video/") && mime !== "application/octet-stream")
      throw new Notice("Drive chưa trả video. Mở link để kiểm tra quyền tải hoặc xác nhận.");
    const name=fileName(h.get("content-disposition"),file.id,mime);
    const length = h.has("content-encoding") ? 0 : Number(h.get("content-length")) || 0;
    reader=response.body.getReader();
    let received=0;
    const head=[];
    while (received < 64) {
      const {done,value}=await reader.read();
      if (done) break;
      head.push(value);
      received+=value.length;
    }
    const prefix=new Uint8Array(await new Blob(head).slice(0,128).arrayBuffer());
    const signature=new TextDecoder().decode(prefix).trimStart();
    if (received<12 || /^[<{\[]/.test(signature) || /^(MZ|PK\x03\x04|%PDF-)/.test(signature))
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
      await (reader || response.body)?.cancel().catch(()=>{});
      if (output) await output.abort().catch(()=>{});
      if (entry) try {
        if (!(await entry.handle.getFile()).size) await folder.removeEntry(entry.filename);
      } catch {}
    }
  }
}
