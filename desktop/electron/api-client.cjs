class ApiUnavailableError extends Error {
  constructor(message, cause = null) {
    super(message);
    this.name = "ApiUnavailableError";
    this.isNetworkOrServerDown = true;
    this.cause = cause;
  }
}

class ApiAuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = "ApiAuthError";
    this.status = status;
  }
}

class ApiClientError extends Error {
  constructor(message, status = 400, data = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.data = data;
  }
}

function parseSetCookies(headers) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const raw = headers.get("set-cookie");
  return raw ? [raw] : [];
}

class ApiClient {
  constructor({ db, defaultServerUrl = "https://kevstore.web.id", fetchImpl = null }) {
    this.db = db;
    this.defaultServerUrl = defaultServerUrl;
    this.fetchImpl = fetchImpl || globalThis.fetch.bind(globalThis);
    this.cookies = this.loadCookies();
  }

  getServerUrl() {
    const saved = this.db.getMeta("server_url");
    return (saved || this.defaultServerUrl).replace(/\/+$/, "");
  }

  setServerUrl(url) {
    const clean = String(url || "").trim().replace(/\/+$/, "");
    if (!clean) {
      throw new Error("URL server tidak boleh kosong");
    }
    new URL(clean);
    this.db.setMeta("server_url", clean);
    this.clearCookies();
    return clean;
  }

  loadCookies() {
    try {
      const raw = this.db.getMeta("auth_cookies_json");
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  saveCookies() {
    this.db.setMeta("auth_cookies_json", JSON.stringify(this.cookies));
  }

  clearCookies() {
    this.cookies = {};
    this.saveCookies();
  }

  updateCookiesFromResponse(response) {
    const list = parseSetCookies(response.headers);
    if (list.length === 0) return;

    let changed = false;
    for (const cookieStr of list) {
      const firstPart = String(cookieStr).split(";")[0];
      const eqIdx = firstPart.indexOf("=");
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (value === "" || value === "deleted") {
        if (name in this.cookies) {
          delete this.cookies[name];
          changed = true;
        }
      } else {
        this.cookies[name] = value;
        changed = true;
      }
    }

    if (changed) {
      this.saveCookies();
    }
  }

  cookieHeader() {
    return Object.entries(this.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  buildUrl(apiPath) {
    const base = this.getServerUrl();
    const cleanPath = String(apiPath || "").replace(/^\/+/, "");
    return `${base}/${cleanPath}`;
  }

  async request(apiPath, { method = "GET", body = undefined, formData = undefined, timeoutMs = 8000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers = {
      Accept: "application/json",
    };

    const cookieStr = this.cookieHeader();
    if (cookieStr) {
      headers.Cookie = cookieStr;
    }

    let requestBody = undefined;
    if (formData) {
      requestBody = formData;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }

    let response;
    try {
      response = await this.fetchImpl(this.buildUrl(apiPath), {
        method,
        headers,
        body: requestBody,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      throw new ApiUnavailableError("Tidak dapat terhubung ke server web.", err);
    }

    clearTimeout(timer);
    this.updateCookiesFromResponse(response);

    if (response.status >= 500) {
      throw new ApiUnavailableError(`Server web mengalami error (${response.status}).`);
    }

    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (err) {
      if (response.status === 404) {
        throw new ApiClientError("Endpoint tidak ditemukan (404).", 404);
      }
      throw new ApiUnavailableError("Respons server web tidak valid (bukan JSON).", err);
    }

    if (response.status === 401 || response.status === 403) {
      throw new ApiAuthError(data.message || "Sesi login berakhir.", response.status);
    }

    if (!response.ok) {
      throw new ApiClientError(data.message || `Request gagal (${response.status}).`, response.status, data);
    }

    return data;
  }
}

module.exports = {
  ApiClient,
  ApiUnavailableError,
  ApiAuthError,
  ApiClientError,
};
