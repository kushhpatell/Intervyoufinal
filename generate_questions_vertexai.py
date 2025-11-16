# ...existing code...
from flask import Flask, jsonify, send_file, abort, request
import json, os, csv, subprocess, sys

BASE = os.path.dirname(__file__)
QPATH = os.path.join(BASE, "questions_ml.json")
CSV_PATH = os.path.join(BASE, "questions_ml.csv")
MD_PATH = os.path.join(BASE, "questions_ml.md")
GEN_SCRIPT = os.path.join(BASE, "generate_questions_vertexai.py")

app = Flask(__name__)

def load_questions():
    if not os.path.exists(QPATH):
        abort(404, description="questions_ml.json not found")
    with open(QPATH, "r", encoding="utf-8") as f:
        return json.load(f)

def write_csv_and_md(data):
    with open(CSV_PATH, "w", newline="", encoding="utf-8") as csvf:
        writer = csv.writer(csvf)
        writer.writerow(["question", "difficulty", "answer"])
        for item in data:
            writer.writerow([item.get("question",""), item.get("difficulty",""), item.get("answer","")])
    with open(MD_PATH, "w", encoding="utf-8") as md:
        md.write("# Generated Interview Questions\n\n")
        for i, item in enumerate(data, 1):
            q = item.get("question", "").strip()
            d = item.get("difficulty", "").strip()
            a = item.get("answer", "").strip()
            md.write(f"## {i}. {q}\n\n- Difficulty: **{d}**\n\n- Answer: {a}\n\n")

@app.route("/questions", methods=["GET"])
def questions():
    return jsonify(load_questions())

@app.route("/questions/csv", methods=["GET"])
def questions_csv():
    if not os.path.exists(CSV_PATH):
        data = load_questions()
        write_csv_and_md(data)
    return send_file(CSV_PATH, as_attachment=True)

@app.route("/questions/md", methods=["GET"])
def questions_md():
    if not os.path.exists(MD_PATH):
        data = load_questions()
        write_csv_and_md(data)
    return send_file(MD_PATH, as_attachment=True)

# New endpoint: generate live questions using your Vertex AI script
@app.route("/questions/live", methods=["GET"])
def questions_live():
    topic = request.args.get("topic", "machine learning")
    count = request.args.get("count", "5")
    # call the generator script (uses ADC / service account)
    if not os.path.exists(GEN_SCRIPT):
        return jsonify({"error": "generator script not found", "path": GEN_SCRIPT}), 500
    cmd = [sys.executable, GEN_SCRIPT, topic, count]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    except Exception as e:
        return jsonify({"error": "failed to run generator", "details": str(e)}), 500
    if proc.returncode != 0:
        return jsonify({"error": "generator failed", "stdout": proc.stdout, "stderr": proc.stderr}), 500
    out = proc.stdout.strip()
    try:
        parsed = json.loads(out)
        return jsonify(parsed)
    except Exception:
        # if not strict JSON, return raw model text
        return jsonify({"raw": out})

if __name__ == "__main__":
    try:
        data = load_questions()
        write_csv_and_md(data)
    except Exception:
        pass
    app.run(host="0.0.0.0", port=4000)
# ...existing code...