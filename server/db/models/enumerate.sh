#!/bin/bash

for file in $(fd --glob "*.py"); do
  echo "File $file:"
  cat "$file"
  echo ""
done
