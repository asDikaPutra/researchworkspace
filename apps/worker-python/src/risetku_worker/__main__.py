"""One bounded message from stdin, one result on stdout. No broker or file access."""

import sys
from typing import BinaryIO, TextIO

from .extraction.contract import MAX_BYTES, validate_message


def run(source: BinaryIO, output: TextIO) -> int:
    try:
        receipt = validate_message(source.read(MAX_BYTES + 1))
    except ValueError:
        # Do not echo input, exception messages, or even untrusted job IDs.
        print('{"error":"invalid_message"}', file=output)
        return 2
    print(receipt.model_dump_json(by_alias=True), file=output)
    return 0


if __name__ == "__main__":
    sys.exit(run(sys.stdin.buffer, sys.stdout))
