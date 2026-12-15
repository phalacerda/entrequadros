"""Build the private Pages release without publishing or contacting any service."""
import importlib.util
import os
import re
from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
CUSTOM_HOST = "entrequadros.phlacerda.com"
PORTABLE_HOST = "entrequadros-fixture.example.invalid"


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError("Modelo do Worker mudou; revisar o empacotamento antes de publicar.")
    return source.replace(old, new, 1)


def build(project_ref, public_key, secret, pilot_host, out):
    if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev", pilot_host):
        raise ValueError("Informe o hostname do piloto direto no Pages.")
    if not re.fullmatch("[a-z0-9]{20}", project_ref):
        raise ValueError("Informe o identificador do projeto Supabase, não uma URL.")
    if not (ROOT / "v7" / "web").is_dir():
        raise ValueError("Aplicação ausente.")
    spec = importlib.util.spec_from_file_location("pages_pack", ROOT / "v7/empacotar.py")
    pack = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pack)
    pack.PROJECT = f"https://{project_ref}.supabase.co"
    original = pack.resource
    worker = original("worker.mjs")
    worker = replace_once(worker, f"connect-src 'self' https://fixture-supabase.example.invalid;", f"connect-src 'self' {pack.PROJECT};")
    worker = replace_once(worker, f"const pilotHost = '{PORTABLE_HOST}';",
                          f"const pilotHost = '{pilot_host}';\nconst releaseHosts = new Set([pilotHost, '{CUSTOM_HOST}']);")
    worker = replace_once(worker, "const project = 'entreqfixture00000000';", f"const project = '{project_ref}';")
    worker = replace_once(worker, "if (url.host !== env.PILOT_HOST.toLowerCase())", "if (!releaseHosts.has(url.host))")
    worker = replace_once(worker, "'https://' + pilotHost) return apiError", "'https://' + url.host) return apiError")
    # The custom domain uses Google sign-in only; keep Basic on the original pilot.
    worker = replace_once(worker, "if (!await authorized(request, env.PILOT_SECRET))",
                          "if (url.host === pilotHost && !await authorized(request, env.PILOT_SECRET))")
    pack.resource = lambda name: worker if name == "worker.mjs" else original(name)
    out.mkdir(mode=0o700, parents=False, exist_ok=False)
    with TemporaryDirectory() as tmp:
        release = pack.build_pilot(Path(tmp) / "release.zip", public_key, secret)
        with ZipFile(release) as bundle:
            bundle.extractall(out)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        build(os.environ.get("SUPABASE_PROJECT_REF", ""), os.environ.get("SUPABASE_PUBLISHABLE_KEY", ""),
              os.environ.get("PILOT_SECRET", ""), os.environ.get("PAGES_PILOT_HOST", ""), args.output)
    except ValueError as err:
        parser.exit(2, f"{err}\n")
