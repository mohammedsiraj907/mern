import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function TasksPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [tasks, setTasks] = useState([]);
  const [taskForm, setTaskForm] = useState({ title: "", description: "", dueDate: "", priority: "medium" });
  const [submitNotes, setSubmitNotes] = useState({});
  const [submitLink, setSubmitLink] = useState({});
  const [reviewState, setReviewState] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/enrollments").then((res) => {
      const list = res.data.enrollments || [];
      setEnrollments(list);
      if (list[0]) setSelectedEnrollment(list[0]._id);
    });
  }, []);

  const loadTasks = async (enrollmentId) => {
    if (!enrollmentId) return;
    try {
      const res = await api.get(`/tasks?enrollmentId=${enrollmentId}`);
      setTasks(res.data.tasks || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadTasks(selectedEnrollment);
  }, [selectedEnrollment]);

  const createTask = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/tasks", { enrollmentId: selectedEnrollment, ...taskForm });
      setTaskForm({ title: "", description: "", dueDate: "", priority: "medium" });
      loadTasks(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const submitWork = async (taskId) => {
    setError("");
    try {
      const link = submitLink[taskId];
      await api.post(`/tasks/${taskId}/submit`, {
        notes: submitNotes[taskId] || "",
        links: link ? [link] : [],
      });
      loadTasks(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const reviewSubmission = async (subId) => {
    setError("");
    const state = reviewState[subId] || { mentorRating: 5, mentorComment: "" };
    try {
      await api.patch(`/tasks/submissions/${subId}/review`, {
        mentorRating: Number(state.mentorRating || 5),
        mentorComment: state.mentorComment || "",
      });
      loadTasks(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Tasks & Project Submissions</h1>
        <select
          className="input max-w-xs"
          value={selectedEnrollment}
          onChange={(e) => setSelectedEnrollment(e.target.value)}
        >
          {enrollments.map((e) => (
            <option key={e._id} value={e._id}>
              {e.internId?.name} — {e.internshipId?.title}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {["admin", "mentor"].includes(user?.role) && selectedEnrollment && (
        <form onSubmit={createTask} className="card p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Assign New Task</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              className="input"
              placeholder="Task title"
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            />
            <input
              type="date"
              required
              className="input"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            />
            <select
              className="input"
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <textarea
            rows={2}
            className="input"
            placeholder="Task instructions & deliverables"
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
          />
          <button className="btn-primary">Assign Task</button>
        </form>
      )}

      <div className="space-y-4">
        {tasks.map((task) => (
          <div key={task._id} className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">{task.title}</div>
                <div className="text-xs text-slate-500">
                  Due: {new Date(task.dueDate).toISOString().slice(0, 10)} • Priority: {task.priority}
                </div>
              </div>
              <span className="badge bg-indigo-50 text-indigo-700">{task.status.replace("_", " ")}</span>
            </div>
            {task.description && <p className="text-sm text-slate-600">{task.description}</p>}

            {user?.role === "intern" && (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  className="input"
                  placeholder="GitHub / Drive deliverable link"
                  value={submitLink[task._id] || ""}
                  onChange={(e) => setSubmitLink({ ...submitLink, [task._id]: e.target.value })}
                />
                <input
                  className="input"
                  placeholder="Submission notes"
                  value={submitNotes[task._id] || ""}
                  onChange={(e) => setSubmitNotes({ ...submitNotes, [task._id]: e.target.value })}
                />
                <button onClick={() => submitWork(task._id)} className="btn-primary">
                  Submit Work
                </button>
              </div>
            )}

            {(task.submissions || []).map((sub) => (
              <div key={sub._id} className="bg-slate-50 rounded-lg p-3 text-sm space-y-2">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Submitted {new Date(sub.submittedAt).toLocaleString()}</span>
                  {sub.mentorRating && <span className="font-semibold text-emerald-700">Rating: {sub.mentorRating}/5</span>}
                </div>
                {sub.notes && <div>{sub.notes}</div>}
                {sub.links?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {sub.links.map((l, idx) => (
                      <a key={idx} href={l} target="_blank" rel="noreferrer" className="text-xs text-indigo-600 underline">
                        {l}
                      </a>
                    ))}
                  </div>
                )}
                {sub.mentorComment && (
                  <div className="text-xs text-slate-700 italic">Mentor Comment: {sub.mentorComment}</div>
                )}
                {["admin", "mentor"].includes(user?.role) && !sub.mentorRating && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <select
                      className="input w-28"
                      value={reviewState[sub._id]?.mentorRating ?? 5}
                      onChange={(e) =>
                        setReviewState({
                          ...reviewState,
                          [sub._id]: { ...(reviewState[sub._id] || {}), mentorRating: e.target.value },
                        })
                      }
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} / 5</option>
                      ))}
                    </select>
                    <input
                      className="input flex-1"
                      placeholder="Review feedback"
                      value={reviewState[sub._id]?.mentorComment ?? ""}
                      onChange={(e) =>
                        setReviewState({
                          ...reviewState,
                          [sub._id]: { ...(reviewState[sub._id] || {}), mentorComment: e.target.value },
                        })
                      }
                    />
                    <button onClick={() => reviewSubmission(sub._id)} className="btn-primary">
                      Approve & Rate
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
