"""Translate visible product names, never machine-readable locale identifiers."""
import re

protected = re.compile(r'<[^>]+>|\{[^{}]*\}|\[[^\]]+\]|(?:https?|chrome|resource)://\S+')
names = {
    'Rosavio': re.compile(r'(?<![\w-])(?:Mozilla )?Firefox(?![\w-])'),
    'Rosavio Beta': re.compile(r'(?<![\w-])Rosavio(?![\w-]|[ \t]+Beta\b)'),
}

def brand_text(text, suffix, target):
    def line(s):
        if s.lstrip().startswith(('#', '!', '<!--', '//')):
            return s
        start = 0
        if suffix == '.ftl':
            if not s[:1].isspace() or s.lstrip().startswith('.'):
                if '=' not in s:
                    return s
                start = s.index('=') + 1
        elif suffix == '.properties':
            sep = re.match(r'\s*[^\s=:]+(?:\s*[:=]|\s+)', s)
            if not sep:
                return s
            start = sep.end()
        elif suffix == '.dtd':
            entity = re.match(r"""\s*<!ENTITY\s+\S+\s+["']""", s)
            if not entity:
                return s
            start = entity.end()
        result = s[:start]
        for m in protected.finditer(s, start):
            result += names[target].sub(target, s[start:m.start()]) + m.group()
            start = m.end()
        return result + names[target].sub(target, s[start:])
    return ''.join(line(s) for s in text.splitlines(keepends=True))
