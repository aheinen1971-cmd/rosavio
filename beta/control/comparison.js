    {
      const [heading, hint, rows, more] = (null /*DATA*/)[l10n.locale];
      const panel = document.createElement('section');
      panel.id = 'beta-comparison';
      function put(parent, tag, text) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        parent.append(node);
        return node;
      }
      put(panel, 'h2', heading);
      put(panel, 'p', hint);
      for (const [label, stable, beta] of rows) {
        const block = put(panel,'div');
        put(block,'h3',label);
        for (const [name,text] of [['Rosavio Stable',stable],['Rosavio Beta',beta]]) {
          const side = put(block,'div');
          put(side,'bdi',name).dir='ltr';
          put(side,'p',text);
        }
      }
      put(panel, 'h4', more[0]);
      const list = put(panel,'ul');
      for (const item of more.slice(1)) put(list,'li',item);
      content.append(panel);
    }
