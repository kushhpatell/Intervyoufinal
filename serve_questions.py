from flask import Flask, jsonify, send_file, abort, request
from flask_cors import CORS
import json, os, csv, subprocess, sys, logging

BASE = os.path.dirname(__file__)
QPATH = os.path.join(BASE, "questions_ml.json")
CSV_PATH = os.path.join(BASE, "questions_ml.csv")
MD_PATH = os.path.join(BASE, "questions_ml.md")
GEN_SCRIPT = os.path.join(BASE, "generate_questions_vertexai.py")

app = Flask(__name__)
CORS(app)  # allow frontend requests during development
logging.basicConfig(level=logging.INFO)


def load_questions():
    if not os.path.exists(QPATH):
        return []
    with open(QPATH, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except Exception:
            return []


def write_csv_and_md(data):
    # CSV
    with open(CSV_PATH, "w", newline="", encoding="utf-8") as csvf:
        writer = csv.writer(csvf)
        writer.writerow(["question", "difficulty", "answer"])
        for item in data:
            writer.writerow([item.get("question", ""), item.get("difficulty", ""), item.get("answer", "")])
    # Markdown
    with open(MD_PATH, "w", encoding="utf-8") as md:
        md.write("# Generated Interview Questions\n\n")
        for i, item in enumerate(data, 1):
            q = item.get("question", "").strip()
            d = item.get("difficulty", "").strip()
            a = item.get("answer", "").strip()
            md.write(f"## {i}. {q}\n\n- Difficulty: **{d}**\n\n- Answer: {a}\n\n")


@app.route("/api/questions", methods=["GET"])
def questions():
    return jsonify(load_questions())


@app.route("/api/questions/csv", methods=["GET"])
def questions_csv():
    data = load_questions()
    write_csv_and_md(data)
    return send_file(CSV_PATH, as_attachment=True)


@app.route("/api/questions/md", methods=["GET"])
def questions_md():
    data = load_questions()
    write_csv_and_md(data)
    return send_file(MD_PATH, as_attachment=True)


@app.route("/api/questions/live", methods=["GET"])
def questions_live():
    topic = request.args.get("topic", "machine learning")
    count = request.args.get("count", "5")
    if not os.path.exists(GEN_SCRIPT):
        return jsonify({"error": "generator script not found", "path": GEN_SCRIPT}), 500

    cmd = [sys.executable, GEN_SCRIPT, topic, count]
    logging.info("Running generator: %s", cmd)
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except Exception as e:
        return jsonify({"error": "failed to run generator", "details": str(e)}), 500

    if proc.returncode != 0:
        return jsonify({"error": "generator failed", "stdout": proc.stdout, "stderr": proc.stderr}), 500

    out = proc.stdout.strip()
    try:
        parsed = json.loads(out)
        return jsonify(parsed)
    except Exception:
        # try to extract first JSON array substring
        start = out.find("[")
        end = out.rfind("]") + 1
        if start != -1 and end != 0:
            try:
                parsed = json.loads(out[start:end])
                return jsonify(parsed)
            except Exception:
                pass
    return jsonify({"raw": out})


if __name__ == "__main__":
    try:
        data = load_questions()
        if data:
            write_csv_and_md(data)
    except Exception:
        pass
    # listen on all interfaces for LAN access
    app.run(host="0.0.0.0", port=4000)
