"""Double-click launcher. Starts a loopback-only studio without persisting API credentials."""
import getpass
import os
from pathlib import Path
import sys
import webbrowser
from tribody.connections import Connections
from tribody.providers import PROVIDERS
from tribody.server import TriBodyApp, ThreadingHTTPServer, make_handler

def configure():
    items=list(PROVIDERS.items())
    for n,(_,cfg) in enumerate(items,1):
        print(f"  {n}. {cfg['label']}")
    choice=input('选择讨论服务，直接回车进入本地模式 > ').strip()
    if not choice.isdigit() or int(choice) not in range(1,len(items)+1):
        return False
    key,cfg=items[int(choice)-1]
    model=input('输入该服务可用的模型 ID > ').strip()
    if not model:
        return False
    secret=os.environ.get(cfg['env']) or getpass.getpass('输入 API Key（隐藏输入，回车跳过）> ').strip()
    if not secret:
        return False
    for other in PROVIDERS.values():
        if other['env']!=cfg['env']:
            os.environ.pop(other['env'],None)
        os.environ.pop(other['model_env'],None)
    os.environ[cfg['env']]=secret
    os.environ[cfg['model_env']]=model
    return True

def main():
    online='--discuss' in sys.argv and configure()
    root=Path(__file__).resolve().parent
    app=TriBodyApp(root/'data'/'research',demo_mode=not online,listen_port=8878)
    app.studio.connections = Connections(online)
    try:
        with ThreadingHTTPServer(('127.0.0.1',8878),make_handler(app)) as server:
            print('MCM Studio  http://127.0.0.1:8878/   Ctrl+C 停止服务')
            print('讨论 API 已启用，发送前请检查上下文。' if online else '右上角「API 设置」可启用模型讨论。')
            webbrowser.open('http://127.0.0.1:8878/')
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError as e:
        print('请先关闭原有工作台窗口再启动。',e)
        sys.exit(1)
    finally:
        app.close()

if __name__=='__main__':
    main()

