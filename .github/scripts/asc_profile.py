"""App Store Connect API ile Push Notifications yeteneğini açar ve aps-environment
içeren bir App Store dağıtım profili üretip verilen yola yazar."""
import base64
import os
import sys
import time

import jwt
import requests

BUNDLE = os.environ.get("BUNDLE_ID", "com.sockettype.app")
PROFILE_NAME = "SocketType CI AppStore Push"
OUT = sys.argv[1]
B = "https://api.appstoreconnect.apple.com/v1"

key = os.environ["ASC_API_KEY_P8"]
if "\n" in key and "BEGIN" in key:
    key = key.replace("\n", "\n")
token = jwt.encode(
    {"iss": os.environ["ASC_API_ISSUER_ID"], "iat": int(time.time()), "exp": int(time.time()) + 1100, "aud": "appstoreconnect-v1"},
    key,
    algorithm="ES256",
    headers={"kid": os.environ["ASC_API_KEY_ID"], "typ": "JWT"},
)
H = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def call(method, path, **kw):
    r = requests.request(method, B + path, headers=H, timeout=60, **kw)
    if r.status_code >= 400:
        print(method, path, r.status_code, r.text[:600])
    return r


bundles = call("GET", "/bundleIds", params={"filter[identifier]": BUNDLE, "limit": 20}).json()["data"]
bundle = next(b for b in bundles if b["attributes"]["identifier"] == BUNDLE)
bid = bundle["id"]

caps = call("GET", f"/bundleIds/{bid}/bundleIdCapabilities").json()["data"]
changed = False
if not any(c["attributes"]["capabilityType"] == "PUSH_NOTIFICATIONS" for c in caps):
    r = call(
        "POST",
        "/bundleIdCapabilities",
        json={"data": {"type": "bundleIdCapabilities", "attributes": {"capabilityType": "PUSH_NOTIFICATIONS"},
                       "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}}}},
    )
    r.raise_for_status()
    changed = True
    print("Push Notifications capability enabled")

profiles = call("GET", f"/bundleIds/{bid}/profiles", params={"limit": 200}).json()["data"]
mine = [p for p in profiles if p["attributes"]["name"] == PROFILE_NAME]
usable = None
for p in mine:
    a = p["attributes"]
    if changed or a["profileState"] != "ACTIVE" or a["profileType"] != "IOS_APP_STORE":
        call("DELETE", f"/profiles/{p['id']}")
    else:
        usable = p

if not usable:
    certs = call("GET", "/certificates", params={"limit": 200}).json()["data"]
    dist = [c for c in certs if c["attributes"]["certificateType"] in ("DISTRIBUTION", "IOS_DISTRIBUTION")]
    if not dist:
        sys.exit("no distribution certificate")
    r = call(
        "POST",
        "/profiles",
        json={"data": {"type": "profiles", "attributes": {"name": PROFILE_NAME, "profileType": "IOS_APP_STORE"},
                       "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}},
                                         "certificates": {"data": [{"type": "certificates", "id": c["id"]} for c in dist]}}}},
    )
    r.raise_for_status()
    usable = r.json()["data"]
    print("created profile", usable["id"])

content = usable["attributes"]["profileContent"]
with open(OUT, "wb") as f:
    f.write(base64.b64decode(content))
print("profile written:", usable["attributes"]["name"], usable["attributes"]["expirationDate"])
