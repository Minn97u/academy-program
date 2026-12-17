import type {
  AttendanceSheet,
  AttendanceStatus,
  ClassInput,
  ClassRoom,
  Exam,
  ExamDetail,
  ExamInput,
  ExamPaper,
  ExamQuestion,
  ExamReport,
  ExamResult,
  ResultStatus,
  Settings,
  Student,
  StudentDetail,
  StudentInput,
  StudentNote,
  Teacher,
} from "@/shared/types/models";
import { qs, request, upload } from "./client";

export { ApiError, errorMessage } from "./client";

export const api = {
  settings: {
    get: () => request<Settings>("GET", "/settings"),
    update: (patch: { academyName?: string; teacherName?: string }) => request<Settings>("PATCH", "/settings", patch),
  },
  teachers: { list: () => request<Teacher[]>("GET", "/teachers") },
  classes: {
    list: () => request<ClassRoom[]>("GET", "/classes"),
    get: (id: number) => request<ClassRoom>("GET", `/classes/${id}`),
    create: (input: ClassInput, adminKey: string) => request<ClassRoom>("POST", "/classes", input, `Bearer ${adminKey}`),
    update: (id: number, input: Partial<ClassInput>) => request<ClassRoom>("PATCH", `/classes/${id}`, input),
    remove: (id: number) => request<{ deleted: true }>("DELETE", `/classes/${id}`),
  },
  students: {
    list: (f: { classId?: number } = {}) => request<Student[]>("GET", `/students${qs(f)}`),
    get: (id: number) => request<StudentDetail>("GET", `/students/${id}`),
    create: (input: StudentInput) => request<Student>("POST", "/students", input),
    update: (id: number, input: Partial<StudentInput>) => request<Student>("PATCH", `/students/${id}`, input),
    remove: (id: number) => request<{ deleted: true }>("DELETE", `/students/${id}`),
    addNote: (id: number, input: { kind: string; text: string }) => request<StudentNote>("POST", `/students/${id}/notes`, input),
    removeNote: (id: number, noteId: number) => request<{ deleted: true }>("DELETE", `/students/${id}/notes/${noteId}`),
  },
  exams: {
    list: (f: { classId?: number } = {}) => request<Exam[]>("GET", `/exams${qs(f)}`),
    get: (id: number) => request<ExamDetail>("GET", `/exams/${id}`),
    create: (input: ExamInput) => request<Exam>("POST", "/exams", input),
    update: (id: number, input: Partial<ExamInput>) => request<Exam>("PATCH", `/exams/${id}`, input),
    remove: (id: number) => request<{ deleted: true }>("DELETE", `/exams/${id}`),
    saveResult: (examId: number, studentId: number, input: { status: ResultStatus; score?: number; wrongNumbers?: number[] }) =>
      request<ExamResult>("PUT", `/exams/${examId}/results/${studentId}`, input),
    removeResult: (examId: number, studentId: number) => request<{ deleted: true }>("DELETE", `/exams/${examId}/results/${studentId}`),
    /** 시험지 원본·분석 상태·문항 목록. 분석 중(ANALYZING)에는 이 호출을 주기적으로 반복해 완료를 확인한다. */
    paper: (examId: number) => request<ExamPaper>("GET", `/exams/${examId}/paper`),
    /** 시험지(이미지 여러 장 또는 PDF)를 올리고 AI 분석을 시작한다. 기존 시험지는 교체된다. 바로 ANALYZING 상태로 응답한다. */
    uploadPaper: (examId: number, files: File[]) => {
      const form = new FormData();
      for (const file of files) form.append("files", file);
      return upload<ExamPaper>(`/exams/${examId}/paper`, form);
    },
    /** 이미 올린 시험지로 분석을 다시 실행한다. */
    reanalyzePaper: (examId: number) => request<ExamPaper>("POST", `/exams/${examId}/paper/analyze`),
    /** 원본 파일을 새 탭에서 여는 주소. */
    paperFileUrl: (examId: number, fileId: number) => `/api/exams/${examId}/paper/files/${fileId}`,
    /**
     * 문항 정보를 통째로 저장한다(AI 결과 수정 또는 직접 입력). number는 1~문항 수, 중복 불가.
     * questionCount를 함께 보내면 시험의 문항 수도 그 값으로 바뀌고, 범위를 벗어난 오답 번호는 서버가 지운다.
     */
    saveQuestions: (examId: number, questions: ExamQuestion[], questionCount?: number) =>
      request<ExamPaper>("PUT", `/exams/${examId}/questions`, { questions, questionCount }),
    report: (examId: number, studentId: number) => request<ExamReport>("GET", `/exams/${examId}/report/${studentId}`),
    saveComment: (examId: number, studentId: number, comment: string) =>
      request<{ comment: string }>("PUT", `/exams/${examId}/results/${studentId}/comment`, { comment }),
    /** AI가 쓴 종합 코멘트 초안. 저장하지 않으므로 선생님이 고친 뒤 saveComment로 저장한다. */
    draftComment: (examId: number, studentId: number) => request<{ comment: string }>("POST", `/exams/${examId}/report/${studentId}/comment-draft`),
  },
  attendance: {
    byDate: (date: string, classId?: number) => request<AttendanceSheet[]>("GET", `/attendance${qs({ date, classId })}`),
    calendar: (month: string, classId?: number) =>
      request<{ date: string; count: number }[]>("GET", `/attendance/calendar${qs({ month, classId })}`),
    save: (input: { classId: number; studentId: number; date: string; status: AttendanceStatus; memo?: string }) =>
      request<{ studentId: number; date: string; status: AttendanceStatus; memo: string }>("PUT", "/attendance", input),
    updateMemo: (input: { classId: number; studentId: number; date: string; memo: string }) =>
      request<{ updated: true }>("PATCH", "/attendance/memo", input),
    remove: (studentId: number, date: string) => request<{ deleted: true }>("DELETE", `/attendance/${studentId}/${date}`),
  },
};
