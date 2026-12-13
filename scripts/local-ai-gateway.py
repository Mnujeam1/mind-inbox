#!/usr/bin/env python3
"""Loopback-only relay for the Mind Inbox Ask view. No note, token or URL logging."""
import hmac
import json
import os
import re
import secrets
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

ROUTE="/v1/chat/completions"
MAX_BODY=64000
MAX_REPLY=524288
port=int(os.environ.get("MIND_AI_PORT","8766"))
target=os.environ.get("MIND_AI_UPSTREAM","http://127.0.0.1:11434/v1/chat/completions")
provider_key=os.environ.get("MIND_AI_PROVIDER_KEY","")
allowed=os.environ.get("MIND_AI_ORIGIN","http://127.0.0.1:8080")
access=secrets.token_urlsafe(24)
url=urlsplit(target)
origin=urlsplit(allowed)
def safe_url(parsed):
    return parsed.hostname and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment and (
        parsed.scheme=="https" or (parsed.scheme=="http" and parsed.hostname in {"localhost","127.0.0.1"}))
if not safe_url(url) or not url.path.endswith(ROUTE) or not safe_url(origin) or origin.path:
    raise SystemExit("Set a safe, exact MIND_AI_ORIGIN and an HTTPS or loopback Chat Completions upstream.")
if not 1024<=port<=65535 or re.search(r"[\r\n]",provider_key):
    raise SystemExit("Invalid gateway configuration.")

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*_args,**_kwargs):
        return None

direct = build_opener(ProxyHandler({}),NoRedirect())
class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(60)
    def log_message(self,*_args):
        pass
    def allowed_client(self):
        return (self.path==ROUTE and self.headers.get("Origin")==allowed and
                self.headers.get("Host") in {f"127.0.0.1:{port}",f"localhost:{port}"})
    def cors(self):
        self.send_header("Access-Control-Allow-Origin",allowed)
        self.send_header("Vary","Origin")
    def send_payload(self,status,body):
        self.send_response(status)
        if self.allowed_client(): self.cors()
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def deny(self,status):
        self.send_payload(status,b'{"error":"Gateway request failed."}')
    def do_OPTIONS(self):
        if not self.allowed_client(): return self.deny(403)
        self.send_response(204)
        self.cors()
        self.send_header("Access-Control-Allow-Methods","POST")
        self.send_header("Access-Control-Allow-Headers","Content-Type, Authorization")
        if self.headers.get("Access-Control-Request-Private-Network")=="true":
            self.send_header("Access-Control-Allow-Private-Network","true")
        self.end_headers()
    def do_POST(self):
        if not self.allowed_client() or not hmac.compare_digest(
            self.headers.get("Authorization","").encode(),("Bearer "+access).encode()):
            return self.deny(403)
        if self.headers.get_content_type()!="application/json": return self.deny(415)
        try:
            n=int(self.headers.get("Content-Length","0"))
            if n<1 or n>MAX_BODY: return self.deny(413)
            payload=json.loads(self.rfile.read(n))
            model=payload["model"]
            messages=payload["messages"]
            if not isinstance(model,str) or not 1<=len(model)<=150 or not isinstance(messages,list) or len(messages)!=2:
                return self.deny(400)
            for item,expected_role in zip(messages,("system","user")):
                if item["role"]!=expected_role or not isinstance(item["content"],str): return self.deny(400)
            data=json.dumps({"model":model,"messages":[{"role":m["role"],"content":m["content"]} for m in messages],
                             "stream":False,"max_tokens":1200},ensure_ascii=False).encode()
            headers={"Content-Type":"application/json","Accept":"application/json"}
            if provider_key: headers["Authorization"]="Bearer "+provider_key
            with direct.open(Request(target,data=data,headers=headers,method="POST"),timeout=42) as response:
                raw=response.read(MAX_REPLY+1)
                if len(raw)>MAX_REPLY: return self.deny(502)
                answer=json.loads(raw)["choices"][0]["message"]["content"]
                if not isinstance(answer,str): return self.deny(502)
                clean=json.dumps({"choices":[{"message":{"content":answer}}]},ensure_ascii=False).encode()
            return self.send_payload(200,clean) if len(clean)<=MAX_REPLY else self.deny(502)
        except HTTPError as error:
            return self.deny(error.code if error.code in {400,401,403,404,422,429} else 502)
        except (URLError,TimeoutError): return self.deny(502)
        except (KeyError,IndexError,TypeError,ValueError): return self.deny(400)
if __name__=="__main__":
    with HTTPServer(("127.0.0.1",port),Handler) as server:
        print(f"Gateway endpoint: http://127.0.0.1:{port}{ROUTE}\nGateway token (this run only): {access}",flush=True)
        try: server.serve_forever()
        except KeyboardInterrupt: pass
