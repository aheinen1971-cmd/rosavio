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
      const [newsTitle,reason]=(null /*CHANGES*/)[l10n.locale];
      const news=put(content,'section');
      news.id='beta-news';
      news.className='note highlight';
      put(news,'h2',newsTitle);
      put(news,'p',reason);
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
      const extras=(null /*EXTRA27*/)[l10n.locale];
      const exclusive=null /*EXCLUSIVE*/;
      for(const i of [0,6,5])if(!exclusive.includes(i))put(list,'li',extras[i]);
      if(exclusive.length){
      put(panel,'h4',extras[9]);
      const next=put(panel,'section');
      next.className="rv-next-tools";
      for(const i of exclusive)put(next,'p',extras[i]);
      }
      content.append(panel);
    }
