"""Run with python -m tribody.team_server. Use --invite to issue an account code."""
import argparse
import os
from pathlib import Path

from .team import create_app


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--invite",action="store_true")
    parser.add_argument("--local", action="store_true", help="loopback-only HTTP preview")
    args = parser.parse_args()
    root = Path(os.environ.get("MCM_TEAM_DATA", "data/team-preview" if args.local else "data/team"))
    app = create_app(root,local=args.local)
    if args.invite:
        with app.app_context():
            app.cli.main(args=["invite"],prog_name="mcm")
        return
    from waitress import serve
    host = "0.0.0.0" if not args.local and os.getenv("MCM_CONTAINER") == "1" else "127.0.0.1"
    print("MCM Studio team service on port 8877",flush=True)
    serve(app,host=host,port=8877,threads=6,max_request_body_size=1048576,channel_timeout=200)


if __name__=="__main__":
    main()

