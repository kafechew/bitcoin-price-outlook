# Posts the weekly recap (data/telegram.json, written by build/snapshot.js) to Kai's Telegram channel, once per week.
# Posts only when site.json has "telegramPost": true and the repo has the secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID;
# otherwise it prints what it would post. data/telegram_sent.txt keeps the last week posted, so a re-run never posts twice.
import json, os, sys, urllib.parse, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
post = json.load(open(os.path.join(ROOT, 'data', 'telegram.json'), encoding='utf-8'))
site = json.load(open(os.path.join(ROOT, 'site.json'), encoding='utf-8'))
sent_path = os.path.join(ROOT, 'data', 'telegram_sent.txt')
sent = open(sent_path).read().strip() if os.path.exists(sent_path) else ''
token, chat = os.environ.get('TOKEN', ''), os.environ.get('CHAT', '')
print('telegram: week %s, last posted %s' % (post['made'], sent or 'never'))
print('--- would post ---\n%s\n%s\n---' % (post['photo'], post['text']))
if not site.get('telegramPost'):
    print('telegram: switched off in site.json, nothing posted'); sys.exit(0)
if not token or not chat:
    print('telegram: no bot token or chat id in the repo secrets, nothing posted'); sys.exit(0)
if sent == post['made']:
    print('telegram: this week was already posted'); sys.exit(0)
data = urllib.parse.urlencode({'chat_id': chat, 'photo': post['photo'], 'caption': post['text']}).encode()
try:
    r = json.load(urllib.request.urlopen(urllib.request.Request('https://api.telegram.org/bot%s/sendPhoto' % token, data=data), timeout=30))
except Exception as e:
    print('telegram: post failed (%s)' % type(e).__name__); sys.exit(1)
if not r.get('ok'):
    print('telegram: post refused: %s' % r.get('description', '')); sys.exit(1)
open(sent_path, 'w').write(post['made'] + '\n')
print('telegram: posted week %s' % post['made'])
