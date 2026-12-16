"""Write the Android client configuration from an Actions secret without logging it."""

import json
import os
from pathlib import Path
import tempfile


def write_client(raw, destination):
    try:
        data = json.loads(raw)
        project = data["project_info"]
        clients = data["client"]
        valid = (
            project["project_id"] == "co-parenting-517401"
            and project["project_number"] == "185081039449"
            and len(clients) == 1
        )
        identity = clients[0]["client_info"]
        valid = valid and (
            identity["android_client_info"]["package_name"] == "app.tesserix.coparenting"
            and identity["mobilesdk_app_id"].startswith("1:185081039449:android:")
            and len(clients[0]["api_key"]) == 1
            and isinstance(clients[0]["api_key"][0]["current_key"], str)
            and bool(clients[0]["api_key"][0]["current_key"])
            and not any(field in raw for field in ("private_key", "client_secret", "refresh_token", "service_account"))
        )
        if not valid:
            raise ValueError("Invalid Android Firebase configuration")
    except (ValueError, KeyError, TypeError, IndexError, AttributeError):
        raise ValueError("Invalid Android Firebase configuration") from None
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=destination.parent, delete=False) as temporary:
        json.dump(data, temporary, indent=2)
        temporary.write("\n")
    os.replace(temporary.name, destination)


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[1] / "apps/mobile/firebase/android-client.json"
    try:
        write_client(os.environ.get("ANDROID_GOOGLE_SERVICES_JSON", ""), target)
    except ValueError as error:
        raise SystemExit(str(error)) from None
