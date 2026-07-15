const Net = (() => {
  let token = localStorage.getItem('riftfall_token') || null;
  let socket = null;

  function setToken(t) {
    token = t;
    if (t) localStorage.setItem('riftfall_token', t);
    else localStorage.removeItem('riftfall_token');
  }

  function getToken() {
    return token;
  }

  async function api(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function connectSocket() {
    if (socket) return socket;
    socket = io({ auth: { token } });
    return socket;
  }

  function disconnectSocket() {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
  }

  return {
    setToken, getToken, api, connectSocket, disconnectSocket,
    get socket() { return socket; },
  };
})();
