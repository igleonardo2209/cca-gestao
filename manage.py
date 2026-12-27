#!/usr/bin/env python
import os
import sys

if __name__ == "__main__":
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    # Modo de desenvolvimento só pela linha de comando local. O servidor de
    # produção entra por config/wsgi.py, onde o DEBUG fica desligado.
    os.environ.setdefault("CCA_DEBUG", "1")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)
