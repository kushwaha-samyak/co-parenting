window.onload = async () => {
  const status = document.getElementById('session-status');
  const login = document.getElementById('session-login');
  const retry = document.getElementById('session-retry');
  const expired = () => {
    status.textContent = 'Your session has expired. Sign in with Google again, then retry your request.';
    login.hidden = false;
  };
  const render = authenticated => {
    SwaggerUIBundle({
      url: '/openapi.json', dom_id: '#swagger-ui', withCredentials: true,
      persistAuthorization: false, filter: true, docExpansion: 'list',
      displayOperationId: true, supportedSubmitMethods: authenticated ? ['get', 'post', 'delete'] : [],
      validatorUrl: null,
      plugins: [() => ({ components: {
        authorizeBtn: () => null, authorizationPopup: () => null, authorizeOperationBtn: () => null
      } }), window.CommonGroundForms],
      responseInterceptor: response => {
        if (response.status === 401) expired();
        return response;
      }
    });
  };
  try {
    const session = await fetch('/api/v1/session', {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000)
    });
    if (session.status === 401) {
      expired();
      return;
    }
    if (!session.ok) throw new Error('Session unavailable');
    status.textContent = 'Signed in with Google. Try it out uses this session automatically; no token is needed.';
    render(true);
  } catch {
    status.textContent = 'Your session could not be checked. Reload to retry.';
    retry.hidden = false;
    render(false);
  }
};
