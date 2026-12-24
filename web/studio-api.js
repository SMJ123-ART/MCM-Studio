(() => {
  'use strict';
  const csrf = document.querySelector('meta[name="mcm-csrf"]')?.content;
  const base = csrf ? location.pathname + 'api/mcm/' : '/api/mcm/';
  async function request(route, body, timeout = 6000) {
    if (location.protocol === 'file:') throw new Error('离线演示');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), csrf ? Math.max(timeout, 45000) : timeout);
    try {
      const response = await fetch(base + route, {
        cache: 'no-store', signal: controller.signal,
        method: body ? (route === 'paper' ? 'PUT' : 'POST') : 'GET',
        headers: {...(csrf ? {'X-MCM-CSRF': csrf} : {}), ...(body ? {'Content-Type': 'application/json'} : {})},
        body: body && JSON.stringify(body)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true) {
        throw Object.assign(new Error(data.error || '接口不可用 ' + response.status), {status: response.status});
      }
      return data;
    } catch (e) {
      if (!e.status) throw new Error('后端连接中断或超时');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  function paper(raw) {
    return {...raw, resolved: raw.resolved_review_ids, fontSize: raw.font_size, paperSize: raw.page_size,
      items: raw.review_items.map(r => ({...r, fixText: r.fix_text}))};
  }

  let seed = document.getElementById('guest-state');
  async function snapshot(pid) {
    const cached = seed;
    seed = null;
    cached?.remove();
    const data = cached && !pid ? JSON.parse(cached.textContent) : await request('state' + (pid ? '?problem_id=' + encodeURIComponent(pid) : ''), null, 3500);
    if (data.is_demo === true) return data;
    if (data.is_demo === false && data.selected_problem_id === null && data.problems?.length && !data.paper) return data;
    if (data.is_demo !== false || !data.problems?.some(p => p.id === data.selected_problem_id)
        || data.paper?.problem_id !== data.selected_problem_id || !Array.isArray(data.tasks)
        || !Array.isArray(data.logs) || typeof data.paper.html !== 'string') throw new Error('工作区快照不完整');
    return {...data, paper: paper(data.paper)};
  }

  window.StudioAPI = {
    request, hosted: !!csrf,
    snapshot,
    knowledge: () => request("knowledge"),
    generateTopics: (topic_ids, hint = '') => request('topics/generate', hint ? {topic_ids, hint} : {topic_ids}, 130000),
    updateTopic: (problem_id, fields) => request('topics/update', {problem_id, fields}, 15000),
    removeTopic: problem_id => request('topics/remove', {problem_id}, 15000),
    updateArtifact: (problem_id, role, text) => request('artifacts/update', {problem_id, role, text}, 15000),
    setTeamRoles: (uid, roles) => request('team/roles', {uid, roles}, 15000),
    select: problem_id => request('problem/select', {problem_id}),
    reset: () => request('reset', {}),
    retry: (problem_id, decision_id) => request('retry', {problem_id, decision_id}),
    method: (problem_id, method_index, reopen = false) => request('method/select', {problem_id, method_index, reopen}),
    resolve: (problem_id, decision_id, chosen) => request('decision/resolve', {problem_id, decision_id, chosen}, 130000),
    advance: (problem_id, task_id, status) => request('task/advance', {problem_id, task_id, status}, 350000),
    save: (problem_id, draft, base_updated_at) => request('paper', {
      problem_id, html: draft.html, resolved_review_ids: draft.resolved,
      font_size: draft.fontSize, page_size: draft.paperSize, base_updated_at
    }),
    assist: async payload => {
      const data = await request('assist', payload, 130000);
      if (!['llm','simulation'].includes(data.mode) || !data.suggestion?.trim()) throw new Error('模型未返回有效文本');
      return data.suggestion;
    },
    review: async (problem_id, base_updated_at) => {
      const data = await request('review', {problem_id, base_updated_at}, 130000);
      if (!['llm','simulation'].includes(data.mode)) throw new Error('未收到模型审稿结果');
      return paper(data);
    }
  };
})();
