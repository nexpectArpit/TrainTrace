"""Private S3-compatible adapter for durable run files on ephemeral app hosts."""

from pathlib import Path
import os

from config import (
    OBJECT_STORAGE_ACCESS_KEY_ID,
    OBJECT_STORAGE_BUCKET,
    OBJECT_STORAGE_ENDPOINT,
    OBJECT_STORAGE_REGION,
    OBJECT_STORAGE_SECRET_ACCESS_KEY,
)


def enabled():
    return bool(
        OBJECT_STORAGE_ENDPOINT
        and OBJECT_STORAGE_REGION
        and OBJECT_STORAGE_ACCESS_KEY_ID
        and OBJECT_STORAGE_SECRET_ACCESS_KEY
        and OBJECT_STORAGE_BUCKET
    )


def _client():
    if not enabled():
        return None
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=OBJECT_STORAGE_ENDPOINT,
        region_name=OBJECT_STORAGE_REGION,
        aws_access_key_id=OBJECT_STORAGE_ACCESS_KEY_ID,
        aws_secret_access_key=OBJECT_STORAGE_SECRET_ACCESS_KEY,
        config=Config(s3={"addressing_style": "path"}),
    )


def upload_file(key, path):
    client = _client()
    if client is None:
        return False
    try:
        with Path(path).open("rb") as contents:
            client.upload_fileobj(contents, OBJECT_STORAGE_BUCKET, key)
    except Exception as exc:
        raise RuntimeError(
            "Artifact upload failed. Check Neon Object Storage bucket, credentials, network, and quota."
        ) from exc
    return True


def download_file(key, path):
    client = _client()
    if client is None:
        return False
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_name(destination.name + ".download")
    try:
        with temporary.open("wb") as contents:
            client.download_fileobj(OBJECT_STORAGE_BUCKET, key, contents)
    except Exception as exc:
        temporary.unlink(missing_ok=True)
        from botocore.exceptions import ClientError

        if isinstance(exc, ClientError) and exc.response.get("Error", {}).get("Code") in {
            "404",
            "NoSuchKey",
            "NotFound",
        }:
            return False
        raise RuntimeError("Artifact download failed; check Neon Object Storage credentials and connectivity.") from exc
    os.replace(temporary, destination)
    return True
