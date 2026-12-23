import boto3
from botocore.config import Config as BotoConfig
from .config import Config

def make_s3_client(cfg: Config):
    return boto3.client(
        "s3",
        endpoint_url=cfg.r2_endpoint,
        aws_access_key_id=cfg.r2_access_key,
        aws_secret_access_key=cfg.r2_secret_key,
        region_name="auto",
        config=BotoConfig(signature_version="s3v4", retries={"max_attempts": 3}),
    )


def upload_bytes(s3, bucket: str, key: str, data: bytes, content_type: str) -> None:
    s3.put_object(Bucket=bucket, Key=key, Body=data, ContentType=content_type)

def upload_file(s3, bucket: str, key: str, local_path: str, content_type: str) -> None:
    s3.upload_file(local_path, bucket, key, ExtraArgs={"ContentType": content_type})

def delete_prefix(s3, bucket: str, prefix: str) -> int:
    """Deletes all objects under a prefix. Returns count."""
    paginator = s3.get_paginator("list_objects_v2")
    deleted = 0
    for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
        objects = [{"Key": o["Key"]} for o in page.get("Contents", [])]
        if objects:
            s3.delete_objects(Bucket=bucket, Delete={"Objects": objects})
            deleted += len(objects)
    return deleted
