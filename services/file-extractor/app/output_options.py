def should_write_rich_artifacts(options: dict) -> bool:
    return options.get("outputMode") != "markdown-only"
