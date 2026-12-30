"""Opt-in synthetic Secret Service probe. No real credentials or default collection."""
import secrets
import sys
import gi

gi.require_version("Secret", "1")
from gi.repository import Secret, GLib


def probe():
    schema = Secret.Schema.new("org.forces.Experiment", Secret.SchemaFlags.NONE,
                               {"probe": Secret.SchemaAttributeType.STRING})
    attrs = {"probe": secrets.token_hex(16)}
    collection = Secret.Collection.for_alias_sync(
        Secret.Service.get_sync(Secret.ServiceFlags.OPEN_SESSION, None),
        Secret.COLLECTION_SESSION, Secret.CollectionFlags.NONE, None)
    if collection is None or collection.get_locked():
        return False
    canary = secrets.token_urlsafe(32)
    try:
        if not Secret.password_store_sync(schema, attrs, Secret.COLLECTION_SESSION,
                                          "Forces disposable probe", canary, None):
            return False
        if Secret.password_lookup_sync(schema, attrs, None) != canary:
            return False
    finally:
        Secret.password_clear_sync(schema, attrs, None)
    return Secret.password_lookup_sync(schema, attrs, None) is None


if __name__ == "__main__":
    if sys.argv[1:] != ["--test-session-collection"]:
        sys.exit("Explicit --test-session-collection required")
    try:
        if probe():
            print("Session collection round trip and deletion passed")
            sys.exit(0)
    except GLib.Error:
        pass
    sys.exit("Secret Service unavailable or failed. Private reads disabled.")
