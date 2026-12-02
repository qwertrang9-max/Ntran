(function () {
  var root = document.getElementById('nro-chatbot');
  if (!root) return;

  var STORAGE_KEY = 'nro-hoasen-chat-v1';
  var state = { open: false, greeted: false, invited: false, messages: [] };
  try {
    var saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.messages)) {
      state = saved;
    }
  } catch (_err) {}

  function saveState() {
    try {
      state.messages = state.messages.slice(-40);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {}
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function safeHref(url) {
    var u = String(url || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (/^\/(?!\/)/.test(u)) {
      if (window.NroEnv && window.NroEnv.isStatic) return '#' + u;
      return u;
    }
    return '#';
  }

  root.className = 'nro-chat';
  root.hidden = false;

  var panel = el('section', 'nro-chat-khung');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Trợ lý hỏi đáp Ngọc Rồng Hoa Sen');
  panel.hidden = true;

  var head = el('header', 'nro-chat-dau');
  var avatar = el('img');
  avatar.src = window.NroEnv ? window.NroEnv.assetUrl('/images/nro-hoasen.png') : './images/nro-hoasen.png';
  avatar.alt = 'Ngọc Rồng Hoa Sen';
  avatar.width = 36;
  avatar.height = 36;
  var titleBox = el('div', 'nro-chat-ten');
  titleBox.appendChild(el('strong', '', 'Trợ lý NRO Hoa Sen'));
  titleBox.appendChild(el('span', '', 'Hỏi đáp nhanh về game'));

  var closeBtn = el('button', 'nro-chat-dong');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng khung chat');
  closeBtn.appendChild(el('i', 'bi bi-x-lg'));
  head.appendChild(avatar);
  head.appendChild(titleBox);
  head.appendChild(closeBtn);

  var log = el('div', 'nro-chat-tin');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');

  var form = el('form', 'nro-chat-nhap');
  var input = el('input');
  input.type = 'text';
  input.maxLength = 300;
  input.placeholder = 'Nhập câu hỏi...';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Câu hỏi của bạn');
  var sendBtn = el('button');
  sendBtn.type = 'submit';
  sendBtn.setAttribute('aria-label', 'Gửi câu hỏi');
  sendBtn.appendChild(el('i', 'bi bi-send-fill'));
  form.appendChild(input);
  form.appendChild(sendBtn);

  panel.appendChild(head);
  panel.appendChild(log);
  panel.appendChild(form);

  var toggleBtn = el('button', 'nro-chat-nut');
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-label', 'Mở trợ lý hỏi đáp');
  toggleBtn.setAttribute('aria-expanded', 'false');
  toggleBtn.appendChild(el('i', 'bi bi-chat-dots-fill'));

  root.appendChild(panel);
  root.appendChild(toggleBtn);

  var sending = false;

  async function callApi(payload) {
    if (window.NroEnv) {
      return window.NroEnv.apiFetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    var resp = await fetch('/api/chatbot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    var data = await resp.json();
    if (!data.success) throw new Error(data.message || 'Trợ lý đang bận, bạn thử lại sau nhé.');
    return data;
  }

  function renderTextWithLinks(container, text) {
    var regex = /https?:\/\/[^\s<>"']+/g;
    var lastIndex = 0;
    var match;
    while ((match = regex.exec(text)) !== null) {
      var url = match[0].replace(/[.,;:!?)\]]+$/, '');
      container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      var label = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      var a = el('a', '', label);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      container.appendChild(a);
      lastIndex = match.index + url.length;
      regex.lastIndex = lastIndex;
    }
    container.appendChild(document.createTextNode(text.slice(lastIndex)));
  }

  function scrollBottom() {
    log.scrollTop = log.scrollHeight;
  }

  function renderMessage(msg) {
    var row = el('div', 'nro-chat-dong-tin' + (msg.role === 'user' ? ' nro-chat-dong-tin--toi' : ''));
    var bubble = el('div', 'nro-chat-bong');
    if (msg.title) bubble.appendChild(el('span', 'nro-chat-tieu-de', msg.title));
    renderTextWithLinks(bubble, msg.text || '');

    if (msg.source && msg.source.url) {
      var src = el('span', 'nro-chat-nguon');
      src.appendChild(document.createTextNode('Xem thêm: '));
      var link = el('a', '', msg.source.tieu_de || 'Mở trang');
      link.href = safeHref(msg.source.url);
      if (/^\/(?!\/)/.test(msg.source.url)) {
        link.dataset.nav = '';
        link.dataset.route = msg.source.url;
      }
      src.appendChild(link);
      bubble.appendChild(src);
    }

    if (msg.zalo) {
      var zaloUrl = safeHref(root.dataset.zalo || '');
      if (zaloUrl && zaloUrl !== '#') {
        var zaloWrap = el('span', 'nro-chat-nguon');
        var zaloA = el('a', '', 'Mở nhóm Zalo cộng đồng');
        zaloA.href = zaloUrl;
        zaloA.target = '_blank';
        zaloA.rel = 'noopener noreferrer';
        zaloWrap.appendChild(zaloA);
        bubble.appendChild(zaloWrap);
      }
    }

    row.appendChild(bubble);

    if (Array.isArray(msg.choices) && msg.choices.length > 0) {
      var choicesBox = el('div', 'nro-chat-chon');
      if (msg.choiceLabel) choicesBox.appendChild(el('span', 'nro-chat-nhan', msg.choiceLabel));
      msg.choices.forEach(function (c) {
        var btn = el('button', '', c.cau_hoi);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          sendQuery({ action: 'pick', id: c.id }, c.cau_hoi);
        });
        choicesBox.appendChild(btn);
      });
      if (msg.allowNone) {
        var noneBtn = el('button', '', 'Chủ đề khác (Liên hệ Zalo)');
        noneBtn.type = 'button';
        noneBtn.addEventListener('click', function () {
          addMessage({
            role: 'bot',
            text: 'Bạn có thể tham gia nhóm Zalo để được Admin hỗ trợ trực tiếp hoặc gửi yêu cầu tại mục Góp ý nhé!',
            zalo: true
          });
        });
        choicesBox.appendChild(noneBtn);
      }
      row.appendChild(choicesBox);
    }

    if (msg.logId && msg.canRate) {
      var rate = el('div', 'nro-chat-danh-gia');
      if (msg.ratedText) {
        rate.textContent = msg.ratedText;
      } else {
        var rateBtn = el('button', '', 'Nếu câu trả lời chưa đúng ý, bấm vào đây');
        rateBtn.type = 'button';
        rateBtn.addEventListener('click', async function () {
          rate.textContent = '...';
          try {
            var res = await callApi({ action: 'feedback', log_id: msg.logId });
            msg.ratedText = res.tra_loi || 'Cảm ơn bạn!';
          } catch (_err) {
            msg.ratedText = 'Chưa gửi được đánh giá.';
          }
          rate.textContent = msg.ratedText;
          saveState();
        });
        rate.appendChild(rateBtn);
      }
      row.appendChild(rate);
    }

    log.appendChild(row);
  }

  function addMessage(msg) {
    state.messages.push(msg);
    renderMessage(msg);
    scrollBottom();
    saveState();
  }

  function setBusy(busy) {
    sending = busy;
    sendBtn.disabled = busy;
    log.querySelectorAll('.nro-chat-chon button').forEach(function (b) {
      b.disabled = busy;
    });
  }

  async function sendQuery(payload, userText) {
    if (sending) return;
    addMessage({ role: 'user', text: userText });
    setBusy(true);
    var waiting = el('div', 'nro-chat-dong-tin nro-chat-cho');
    waiting.appendChild(el('div', 'nro-chat-bong', 'Đang tìm câu trả lời...'));
    log.appendChild(waiting);
    scrollBottom();

    try {
      var res = await callApi(payload);
      waiting.remove();
      addMessage({
        role: 'bot',
        title: res.cau_hoi || (res.nguon && res.nguon.muc) || '',
        text: res.tra_loi || '',
        source: res.nguon || null,
        choices: res.lien_quan || res.goi_y || [],
        choiceLabel: res.loai === 'goi_y' ? 'Gợi ý nhanh:' : 'Câu hỏi liên quan:',
        allowNone: res.loai === 'goi_y',
        zalo: res.loai === 'khong',
        canRate: res.loai === 'qa' || res.loai === 'bai',
        logId: res.log_id || 0
      });
    } catch (err) {
      waiting.remove();
      addMessage({ role: 'bot', text: err.message });
    }
    setBusy(false);
    input.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (text.length < 2 || sending) return;
    input.value = '';
    sendQuery({ action: 'ask', question: text }, text);
  });

  async function greetOnce() {
    if (state.greeted) return;
    state.greeted = true;
    try {
      var res = await callApi({ action: 'hello' });
      addMessage({
        role: 'bot',
        text: res.loi_chao || 'Xin chào!',
        choices: res.goi_y || [],
        choiceLabel: 'Mọi người hay hỏi:'
      });
    } catch (_err) {
      state.greeted = false;
      addMessage({ role: 'bot', text: 'Chào bạn! Bạn cần hỗ trợ gì về Ngọc Rồng Hoa Sen?' });
    }
  }

  var inviteEl = null;
  function hideInvite(remember) {
    if (inviteEl) {
      inviteEl.remove();
      inviteEl = null;
    }
    root.classList.remove('nro-chat--dang-moi');
    if (remember && !state.invited) {
      state.invited = true;
      saveState();
    }
  }

  function setOpen(open) {
    state.open = open;
    panel.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggleBtn.firstChild.className = open ? 'bi bi-chevron-down' : 'bi bi-chat-dots-fill';
    saveState();
    if (open) {
      hideInvite(true);
      greetOnce();
      scrollBottom();
      input.focus({ preventScroll: true });
    }
  }

  toggleBtn.addEventListener('click', function () { setOpen(!state.open); });
  closeBtn.addEventListener('click', function () { setOpen(false); toggleBtn.focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.open) {
      setOpen(false);
      toggleBtn.focus();
    }
  });

  if (!state.invited && !state.open && state.messages.length === 0) {
    setTimeout(function () {
      if (state.open || state.invited || inviteEl) return;
      inviteEl = el('div', 'nro-chat-moi');
      var txtBtn = el('button', 'nro-chat-moi-chu', root.dataset.moi || 'Bạn cần mình hỗ trợ gì không?');
      txtBtn.type = 'button';
      txtBtn.addEventListener('click', function () { setOpen(true); });
      var dismissBtn = el('button', 'nro-chat-moi-tat');
      dismissBtn.type = 'button';
      dismissBtn.setAttribute('aria-label', 'Đóng gợi ý');
      dismissBtn.appendChild(el('i', 'bi bi-x'));
      dismissBtn.addEventListener('click', function () { hideInvite(true); });
      inviteEl.appendChild(txtBtn);
      inviteEl.appendChild(dismissBtn);
      root.appendChild(inviteEl);
      root.classList.add('nro-chat--dang-moi');
    }, 3500);
  }

  state.messages.forEach(renderMessage);
  if (state.open) setOpen(true);
})();
