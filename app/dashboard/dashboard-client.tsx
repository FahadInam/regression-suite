"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable
} from "@tanstack/react-table";
import Papa from "papaparse";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  History,
  LayoutDashboard,
  LogOut,
  MessageSquarePlus,
  Pencil,
  Plus,
  Save,
  Settings,
  Trash2,
  Upload,
  UserCog
} from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import type { ActivityLog, Comment, Json, QaCategory, QaModule, TableColumn, TaskRow } from "@/lib/database.types";
import type { Release } from "@/lib/database.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type DashboardClientProps = {
  userEmail: string;
  isOwner: boolean;
};

type ImportStatus = {
  active: boolean;
  message: string;
  rows: number;
  categories: number;
  columns: number;
};

function keyFromName(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatValue(value: Json | undefined) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function inferColumnType(name: string): TableColumn["type"] {
  const key = keyFromName(name);
  if (key.includes("status")) return "status";
  if (key.includes("priority")) return "priority";
  if (key.includes("date") || key.endsWith("_at")) return "date";
  if (key.includes("owner") || key.includes("assignee")) return "owner";
  return "text";
}

function chunkArray<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function hasMeaningfulCsvData(row: Record<string, string>, headers: string[]) {
  return headers.some((header) => {
    const value = String(row[header] ?? "").trim();
    return value && !["true", "false"].includes(value.toLowerCase());
  });
}

export function DashboardClient({ userEmail, isOwner }: DashboardClientProps) {
  const supabase = createClient();
  const [modules, setModules] = useState<QaModule[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [categories, setCategories] = useState<QaCategory[]>([]);
  const [columns, setColumns] = useState<TableColumn[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [activeModuleId, setActiveModuleId] = useState<string>("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("");
  const [activeReleaseId, setActiveReleaseId] = useState<string>("");
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [moduleOpen, setModuleOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [columnOpen, setColumnOpen] = useState(false);
  const [commentTask, setCommentTask] = useState<TaskRow | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [moduleName, setModuleName] = useState("");
  const [moduleDescription, setModuleDescription] = useState("");
  const [releaseName, setReleaseName] = useState("");
  const [releaseDescription, setReleaseDescription] = useState("");
  const [copyPreviousRelease, setCopyPreviousRelease] = useState(true);
  const [creatingRelease, setCreatingRelease] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [columnName, setColumnName] = useState("");
  const [columnType, setColumnType] = useState<TableColumn["type"]>("text");
  const [columnRequired, setColumnRequired] = useState(false);
  const [taskDrafts, setTaskDrafts] = useState<Record<string, Record<string, string>>>({});
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<ImportStatus>({
    active: false,
    message: "",
    rows: 0,
    categories: 0,
    columns: 0
  });
  const [loading, setLoading] = useState(true);

  const activeModule = modules.find((item) => item.id === activeModuleId);
  const activeRelease = releases.find((item) => item.id === activeReleaseId);
  const activeCategories = useMemo(
    () => categories.filter((item) => item.module_id === activeModuleId).sort((a, b) => a.position - b.position),
    [categories, activeModuleId]
  );
  const activeColumns = useMemo(
    () => columns.filter((item) => item.category_id === activeCategoryId).sort((a, b) => a.position - b.position),
    [columns, activeCategoryId]
  );
  const activeTasks = useMemo(() => tasks.filter((item) => item.category_id === activeCategoryId), [tasks, activeCategoryId]);

  async function loadColumnsForCategory(categoryId: string) {
    const pageSize = 1000;
    const loadedColumns: TableColumn[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("table_columns")
        .select("*")
        .eq("category_id", categoryId)
        .order("position", { ascending: true })
        .range(from, from + pageSize - 1);

      if (error) throw error;
      loadedColumns.push(...((data ?? []) as TableColumn[]));

      if (!data || data.length < pageSize) break;
      from += pageSize;
    }

    setColumns(loadedColumns);
  }

  async function loadTasksForCategory(categoryId: string) {
    setLoading(true);
    const pageSize = 1000;
    const loadedTasks: TaskRow[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("category_id", categoryId)
        .order("updated_at", { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) throw error;
      loadedTasks.push(...((data ?? []) as TaskRow[]));

      if (!data || data.length < pageSize) break;
      from += pageSize;
    }

    setTasks(loadedTasks);
    setLoading(false);
  }

  async function refresh() {
    setLoading(true);
    const releaseResult = await supabase.from("releases").select("*").order("created_at", { ascending: false });
    const loadedReleases = (releaseResult.data ?? []) as Release[];
    const selectedReleaseId = activeReleaseId || loadedReleases[0]?.id || "";

    const [moduleResult, categoryResult, commentResult, activityResult] = await Promise.all([
      selectedReleaseId
        ? supabase.from("qa_modules").select("*").eq("release_id", selectedReleaseId).order("created_at", { ascending: true })
        : supabase.from("qa_modules").select("*").limit(0),
      supabase.from("qa_categories").select("*").order("position", { ascending: true }),
      supabase.from("comments").select("*, profiles(email, full_name)").order("created_at", { ascending: false }),
      supabase.from("activity_log").select("*, profiles(email, full_name)").order("created_at", { ascending: false }).limit(100)
    ]);

    setReleases(loadedReleases);
    if (!activeReleaseId && selectedReleaseId) setActiveReleaseId(selectedReleaseId);
    setModules((moduleResult.data ?? []) as QaModule[]);
    setCategories((categoryResult.data ?? []) as QaCategory[]);
    setComments((commentResult.data ?? []) as Comment[]);
    setActivity((activityResult.data ?? []) as ActivityLog[]);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (modules.length && (!activeModuleId || !modules.some((item) => item.id === activeModuleId))) {
      setActiveModuleId(modules[0].id);
    }
    if (!modules.length) {
      setActiveModuleId("");
      setActiveCategoryId("");
    }
  }, [modules, activeModuleId]);

  useEffect(() => {
    const firstCategory = categories.find((item) => item.module_id === activeModuleId);
    if (activeModuleId && (!activeCategoryId || !categories.some((item) => item.id === activeCategoryId && item.module_id === activeModuleId))) {
      setActiveCategoryId(firstCategory?.id ?? "");
    }
  }, [activeModuleId, activeCategoryId, categories]);

  useEffect(() => {
    if (activeCategoryId) {
      void loadColumnsForCategory(activeCategoryId);
      void loadTasksForCategory(activeCategoryId);
    } else {
      setColumns([]);
      setTasks([]);
    }
  }, [activeCategoryId]);

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  async function switchRelease(releaseId: string) {
    setActiveReleaseId(releaseId);
    setActiveModuleId("");
    setActiveCategoryId("");
    setColumns([]);
    setTasks([]);

    const { data } = await supabase.from("qa_modules").select("*").eq("release_id", releaseId).order("created_at", { ascending: true });
    setModules((data ?? []) as QaModule[]);
  }

  async function createRelease(event: React.FormEvent) {
    event.preventDefault();
    if (releaseName.trim().length < 2) return;

    setCreatingRelease(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const sourceReleaseId = copyPreviousRelease ? activeReleaseId : null;
      const { data: release, error } = await supabase
        .from("releases")
        .insert({
          name: releaseName.trim(),
          description: releaseDescription.trim() || null,
          copied_from_release_id: sourceReleaseId,
          created_by: auth.user?.id
        })
        .select()
        .single();
      if (error) throw error;

      if (sourceReleaseId) {
        setImportStatus({
          active: true,
          message: "Copying previous release as read-only data...",
          rows: 0,
          categories: 0,
          columns: 0
        });

        const { data: sourceModulesData, error: sourceModulesError } = await supabase
          .from("qa_modules")
          .select("*")
          .eq("release_id", sourceReleaseId)
          .order("created_at", { ascending: true });
        if (sourceModulesError) throw sourceModulesError;
        const sourceModules = (sourceModulesData ?? []) as QaModule[];

        const createdModuleMap = new Map<string, string>();
        if (sourceModules.length) {
          const modulePayload = sourceModules.map((moduleItem) => ({
            release_id: release.id,
            source_id: moduleItem.id,
            name: moduleItem.name,
            description: moduleItem.description,
            created_by: auth.user?.id,
            is_readonly: true
          }));
          const { data: createdModules, error: moduleCopyError } = await supabase.from("qa_modules").insert(modulePayload).select();
          if (moduleCopyError) throw moduleCopyError;
          ((createdModules ?? []) as QaModule[]).forEach((moduleItem) => {
            if (moduleItem.source_id) createdModuleMap.set(moduleItem.source_id, moduleItem.id);
          });
        }

        const sourceModuleIds = sourceModules.map((moduleItem) => moduleItem.id);
        const sourceCategories: QaCategory[] = [];
        for (const idChunk of chunkArray(sourceModuleIds, 100)) {
          const { data, error: categoryLoadError } = await supabase.from("qa_categories").select("*").in("module_id", idChunk);
          if (categoryLoadError) throw categoryLoadError;
          sourceCategories.push(...((data ?? []) as QaCategory[]));
        }

        const createdCategoryMap = new Map<string, string>();
        if (sourceCategories.length) {
          const categoryPayload = sourceCategories
            .filter((category) => createdModuleMap.has(category.module_id))
            .map((category) => ({
              module_id: createdModuleMap.get(category.module_id)!,
              source_id: category.id,
              name: category.name,
              position: category.position,
              is_readonly: true
            }));
          for (const payloadChunk of chunkArray(categoryPayload, 500)) {
            const { data, error: categoryCopyError } = await supabase.from("qa_categories").insert(payloadChunk).select();
            if (categoryCopyError) throw categoryCopyError;
            ((data ?? []) as QaCategory[]).forEach((category) => {
              if (category.source_id) createdCategoryMap.set(category.source_id, category.id);
            });
          }
        }

        const sourceCategoryIds = sourceCategories.map((category) => category.id);
        const sourceColumns: TableColumn[] = [];
        const sourceTasks: TaskRow[] = [];
        for (const idChunk of chunkArray(sourceCategoryIds, 25)) {
          const [{ data: columnData, error: columnLoadError }, { data: taskData, error: taskLoadError }] = await Promise.all([
            supabase.from("table_columns").select("*").in("category_id", idChunk).order("position", { ascending: true }),
            supabase.from("tasks").select("*").in("category_id", idChunk)
          ]);
          if (columnLoadError) throw columnLoadError;
          if (taskLoadError) throw taskLoadError;
          sourceColumns.push(...((columnData ?? []) as TableColumn[]));
          sourceTasks.push(...((taskData ?? []) as TaskRow[]));
        }

        if (sourceColumns.length) {
          const columnPayload = sourceColumns
            .filter((column) => createdCategoryMap.has(column.category_id))
            .map((column) => ({
              category_id: createdCategoryMap.get(column.category_id)!,
              source_id: column.id,
              name: column.name,
              key: column.key,
              type: column.type,
              position: column.position,
              required: column.required,
              is_readonly: true
            }));
          for (const payloadChunk of chunkArray(columnPayload, 500)) {
            const { error: columnCopyError } = await supabase.from("table_columns").insert(payloadChunk);
            if (columnCopyError) throw columnCopyError;
          }
        }

        const createdTaskMap = new Map<string, string>();
        if (sourceTasks.length) {
          const taskPayload = sourceTasks
            .filter((task) => createdCategoryMap.has(task.category_id))
            .map((task) => ({
              category_id: createdCategoryMap.get(task.category_id)!,
              source_id: task.id,
              data: task.data,
              created_by: auth.user?.id,
              updated_by: auth.user?.id,
              is_readonly: true
            }));
          for (const payloadChunk of chunkArray(taskPayload, 500)) {
            const { data, error: taskCopyError } = await supabase.from("tasks").insert(payloadChunk).select();
            if (taskCopyError) throw taskCopyError;
            ((data ?? []) as TaskRow[]).forEach((task) => {
              if (task.source_id) createdTaskMap.set(task.source_id, task.id);
            });
          }
        }

        const sourceTaskIds = sourceTasks.map((task) => task.id);
        const sourceComments: Comment[] = [];
        for (const idChunk of chunkArray(sourceTaskIds, 100)) {
          const { data, error: commentLoadError } = await supabase.from("comments").select("*").in("task_id", idChunk);
          if (commentLoadError) throw commentLoadError;
          sourceComments.push(...((data ?? []) as Comment[]));
        }

        if (sourceComments.length) {
          const commentPayload = sourceComments
            .filter((comment) => createdTaskMap.has(comment.task_id))
            .map((comment) => ({
              task_id: createdTaskMap.get(comment.task_id)!,
              source_id: comment.id,
              body: comment.body,
              created_by: auth.user?.id,
              is_readonly: true
            }));
          for (const payloadChunk of chunkArray(commentPayload, 500)) {
            const { error: commentCopyError } = await supabase.from("comments").insert(payloadChunk);
            if (commentCopyError) throw commentCopyError;
          }
        }

        setImportStatus({
          active: true,
          message: `Copied ${sourceModules.length} modules, ${sourceCategories.length} categories, and ${sourceTasks.length} tasks as read-only.`,
          rows: sourceTasks.length,
          categories: sourceCategories.length,
          columns: sourceColumns.length
        });
        window.setTimeout(() => setImportStatus((current) => ({ ...current, active: false })), 4000);
      }

      setReleaseName("");
      setReleaseDescription("");
      setCopyPreviousRelease(true);
      setReleaseOpen(false);
      await refresh();
      await switchRelease(release.id);
    } finally {
      setCreatingRelease(false);
    }
  }

  async function createModule(event: React.FormEvent) {
    event.preventDefault();
    if (moduleName.trim().length < 2) return;
    if (!activeReleaseId) return;
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("qa_modules")
      .insert({ release_id: activeReleaseId, name: moduleName.trim(), description: moduleDescription.trim() || null, created_by: auth.user?.id })
      .select()
      .single();
    if (error) throw error;
    const category = await supabase
      .from("qa_categories")
      .insert({ module_id: data.id, name: "Functional", position: 0 })
      .select()
      .single();
    if (category.data) {
      await supabase.from("table_columns").insert([
        { category_id: category.data.id, name: "Task", key: "task", type: "text", position: 0, required: true },
        { category_id: category.data.id, name: "Status", key: "status", type: "status", position: 1, required: true },
        { category_id: category.data.id, name: "Priority", key: "priority", type: "priority", position: 2, required: false },
        { category_id: category.data.id, name: "Owner", key: "owner", type: "owner", position: 3, required: false }
      ]);
    }
    setModuleName("");
    setModuleDescription("");
    setModuleOpen(false);
    await refresh();
    setActiveModuleId(data.id);
    if (category.data) setActiveCategoryId(category.data.id);
  }

  async function deleteModule(moduleId: string) {
    const moduleItem = modules.find((item) => item.id === moduleId);
    if (moduleItem?.is_readonly) return;
    if (!window.confirm("Delete this module and all of its QA categories?")) return;
    await supabase.from("qa_modules").delete().eq("id", moduleId);
    setActiveModuleId("");
    setActiveCategoryId("");
    await refresh();
  }

  async function renameModule(moduleItem: QaModule) {
    if (moduleItem.is_readonly) return;
    const name = window.prompt("Module name", moduleItem.name);
    if (!name?.trim()) return;
    const description = window.prompt("Module description", moduleItem.description ?? "") ?? "";
    await supabase.from("qa_modules").update({ name: name.trim(), description: description.trim() || null }).eq("id", moduleItem.id);
    await refresh();
  }

  async function createCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!activeModuleId) return;
    if (activeModule?.is_readonly) return;
    if (categoryName.trim().length < 2) return;
    const position = activeCategories.length;
    const { data } = await supabase.from("qa_categories").insert({ module_id: activeModuleId, name: categoryName.trim(), position }).select().single();
    if (data) {
      await supabase.from("table_columns").insert([
        { category_id: data.id, name: "Task", key: "task", type: "text", position: 0, required: true },
        { category_id: data.id, name: "Status", key: "status", type: "status", position: 1, required: true }
      ]);
      setActiveCategoryId(data.id);
    }
    setCategoryName("");
    setCategoryOpen(false);
    await refresh();
  }

  async function deleteCategory(categoryId: string) {
    const category = categories.find((item) => item.id === categoryId);
    if (category?.is_readonly) return;
    if (!window.confirm("Delete this category and its task table?")) return;
    await supabase.from("qa_categories").delete().eq("id", categoryId);
    setActiveCategoryId("");
    await refresh();
  }

  async function renameCategory(category: QaCategory) {
    if (category.is_readonly) return;
    const name = window.prompt("Category name", category.name);
    if (!name?.trim()) return;
    await supabase.from("qa_categories").update({ name: name.trim() }).eq("id", category.id);
    await refresh();
  }

  async function createColumn(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCategoryId) return;
    const category = categories.find((item) => item.id === activeCategoryId);
    if (category?.is_readonly) return;
    if (columnName.trim().length < 2) return;
    const keyBase = keyFromName(columnName) || "column";
    const key = columns.some((item) => item.category_id === activeCategoryId && item.key === keyBase)
      ? `${keyBase}_${Date.now().toString(36)}`
      : keyBase;
    await supabase.from("table_columns").insert({
      category_id: activeCategoryId,
      name: columnName.trim(),
      key,
      type: columnType,
      position: activeColumns.length,
      required: columnRequired
    });
    setColumnName("");
    setColumnType("text");
    setColumnRequired(false);
    setColumnOpen(false);
    await loadColumnsForCategory(activeCategoryId);
  }

  async function deleteColumn(columnId: string) {
    const column = columns.find((item) => item.id === columnId);
    if (column?.is_readonly) return;
    if (!window.confirm("Delete this column? Existing row data for this key will be hidden.")) return;
    await supabase.from("table_columns").delete().eq("id", columnId);
    if (activeCategoryId) await loadColumnsForCategory(activeCategoryId);
  }

  async function renameColumn(column: TableColumn) {
    if (column.is_readonly) return;
    const name = window.prompt("Column name", column.name);
    if (!name?.trim()) return;
    await supabase.from("table_columns").update({ name: name.trim() }).eq("id", column.id);
    if (activeCategoryId) await loadColumnsForCategory(activeCategoryId);
  }

  async function addTask() {
    if (!activeCategoryId) return;
    const category = categories.find((item) => item.id === activeCategoryId);
    if (category?.is_readonly) return;
    const data = Object.fromEntries(activeColumns.map((column) => [column.key, ""]));
    const { data: auth } = await supabase.auth.getUser();
    await supabase.from("tasks").insert({ category_id: activeCategoryId, data, created_by: auth.user?.id, updated_by: auth.user?.id });
    await loadTasksForCategory(activeCategoryId);
  }

  function getDraftValue(task: TaskRow, key: string) {
    return taskDrafts[task.id]?.[key] ?? formatValue(task.data[key]);
  }

  function updateTaskDraft(taskId: string, key: string, value: string) {
    setTaskDrafts((current) => ({
      ...current,
      [taskId]: {
        ...(current[taskId] ?? {}),
        [key]: value
      }
    }));
  }

  function hasTaskDraft(task: TaskRow) {
    const draft = taskDrafts[task.id];
    if (!draft) return false;
    return Object.entries(draft).some(([key, value]) => value !== formatValue(task.data[key]));
  }

  async function saveTask(task: TaskRow) {
    const draft = taskDrafts[task.id];
    if (!draft) return;
    const nextData = { ...task.data, ...draft };
    await supabase.from("tasks").update({ data: nextData }).eq("id", task.id);
    setTaskDrafts((current) => {
      const next = { ...current };
      delete next[task.id];
      return next;
    });
    await loadTasksForCategory(task.category_id);
  }

  async function deleteTask(taskId: string) {
    if (!window.confirm("Delete this task row?")) return;
    await supabase.from("tasks").delete().eq("id", taskId);
    if (activeCategoryId) await loadTasksForCategory(activeCategoryId);
  }

  async function addComment(event: React.FormEvent) {
    event.preventDefault();
    if (!commentTask || !commentBody.trim()) return;
    if (commentTask.is_readonly) return;
    const { data: auth } = await supabase.auth.getUser();
    await supabase.from("comments").insert({ task_id: commentTask.id, body: commentBody.trim(), created_by: auth.user?.id });
    setCommentBody("");
    setCommentTask(null);
    await refresh();
  }

  function exportCsv() {
    const rows = activeTasks.map((task) => {
      const row: Record<string, string> = {};
      activeColumns.forEach((column) => {
        row[column.name] = formatValue(task.data[column.key]);
      });
      row["Comments"] = comments.filter((comment) => comment.task_id === task.id).length.toString();
      return row;
    });
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeModule?.name ?? "qa"}-${activeCategories.find((item) => item.id === activeCategoryId)?.name ?? "tasks"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importCsv(file: File) {
    if (!activeReleaseId) {
      window.alert("Create or select a release before importing CSV.");
      return;
    }

    setImporting(true);
    setImportStatus({
      active: true,
      message: "Reading CSV file...",
      rows: 0,
      categories: 0,
      columns: 0
    });

    try {
      const text = await file.text();
      setImportStatus((current) => ({ ...current, message: "Parsing CSV rows..." }));
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (header) => header.trim()
      });

      if (parsed.errors.length) {
        throw new Error(parsed.errors[0].message);
      }

      const allRows = parsed.data.filter((row) => Object.values(row).some((value) => String(value ?? "").trim()));
      const headers = parsed.meta.fields?.map((field) => field.trim()).filter(Boolean) ?? [];
      const moduleHeader = headers.find((header) => keyFromName(header) === "category");
      const componentHeader = headers.find((header) => ["component", "flow_component"].includes(keyFromName(header)));

      if (!moduleHeader) {
        throw new Error("CSV must include a Category column.");
      }
      if (!componentHeader) {
        throw new Error("CSV must include a Component or Flow / Component column.");
      }

      const rows = allRows.filter(
        (row) => String(row[moduleHeader] ?? "").trim() && String(row[componentHeader] ?? "").trim()
      );
      const dataHeaders = headers.filter((header) => header !== moduleHeader && header !== componentHeader);
      if (!dataHeaders.length) {
        throw new Error("CSV must include at least one task column besides Category and Component.");
      }
      if (!rows.length) {
        throw new Error("No rows with both Category and Component values were found.");
      }
      const firstMeaningfulRow = rows.find((row) => hasMeaningfulCsvData(row, dataHeaders));

      const { data: auth } = await supabase.auth.getUser();
      const moduleNames = Array.from(new Set(rows.map((row) => String(row[moduleHeader] ?? "").trim())));
      const moduleByName = new Map(modules.map((moduleItem) => [moduleItem.name, moduleItem]));
      const missingModuleNames = moduleNames.filter((name) => !moduleByName.has(name));

      setImportStatus({
        active: true,
        message: "Creating missing modules...",
        rows: rows.length,
        categories: 0,
        columns: 0
      });

      if (missingModuleNames.length) {
        const modulePayload = missingModuleNames.map((name) => ({
          release_id: activeReleaseId,
          name,
          description: `Imported from ${file.name}`,
          created_by: auth.user?.id
        }));
        const { data: createdModules, error } = await supabase.from("qa_modules").insert(modulePayload).select();
        if (error) throw error;
        ((createdModules ?? []) as QaModule[]).forEach((moduleItem) => moduleByName.set(moduleItem.name, moduleItem));
      }

      const importedModuleIds = moduleNames
        .map((name) => moduleByName.get(name)?.id)
        .filter((id): id is string => Boolean(id));
      const importedModuleSet = new Set(importedModuleIds);
      const existingCategories = categories.filter((category) => importedModuleSet.has(category.module_id));
      const categoryByModuleAndName = new Map<string, QaCategory>();
      existingCategories.forEach((category) => {
        categoryByModuleAndName.set(`${category.module_id}::${category.name}`, category);
      });

      const categoryPairs = Array.from(
        new Map(
          rows.map((row) => {
            const moduleName = String(row[moduleHeader] ?? "").trim();
            const componentName = String(row[componentHeader] ?? "").trim();
            const moduleItem = moduleByName.get(moduleName)!;
            return [`${moduleItem.id}::${componentName}`, { moduleId: moduleItem.id, componentName }] as const;
          })
        ).values()
      );
      const missingCategoryPairs = categoryPairs.filter((pair) => !categoryByModuleAndName.has(`${pair.moduleId}::${pair.componentName}`));

      setImportStatus((current) => ({
        ...current,
        message: "Creating missing component categories...",
        categories: missingCategoryPairs.length
      }));

      if (missingCategoryPairs.length) {
        const positionByModule = new Map<string, number>();
        existingCategories.forEach((category) => {
          positionByModule.set(category.module_id, Math.max(positionByModule.get(category.module_id) ?? 0, category.position + 1));
        });

        const categoryPayload = missingCategoryPairs.map((pair) => {
          const position = positionByModule.get(pair.moduleId) ?? 0;
          positionByModule.set(pair.moduleId, position + 1);
          return {
            module_id: pair.moduleId,
            name: pair.componentName,
            position
          };
        });
        const { data: createdCategories, error } = await supabase.from("qa_categories").insert(categoryPayload).select();
        if (error) throw error;
        ((createdCategories ?? []) as QaCategory[]).forEach((category) => {
          categoryByModuleAndName.set(`${category.module_id}::${category.name}`, category);
        });
      }

      const categoryIds = categoryPairs
        .map((pair) => categoryByModuleAndName.get(`${pair.moduleId}::${pair.componentName}`)?.id)
        .filter((id): id is string => Boolean(id));
      const knownColumns: TableColumn[] = [];
      for (const categoryIdChunk of chunkArray(categoryIds, 100)) {
        const { data, error } = await supabase
          .from("table_columns")
          .select("*")
          .in("category_id", categoryIdChunk)
          .order("position", { ascending: true });
        if (error) throw error;
        knownColumns.push(...((data ?? []) as TableColumn[]));
      }
      const columnsByCategory = new Map<string, TableColumn[]>();
      knownColumns.forEach((column) => {
        columnsByCategory.set(column.category_id, [...(columnsByCategory.get(column.category_id) ?? []), column]);
      });

      const columnPayload: Array<{
        category_id: string;
        name: string;
        key: string;
        type: TableColumn["type"];
        position: number;
        required: boolean;
      }> = [];
      categoryIds.forEach((categoryId) => {
        const existingForCategory = columnsByCategory.get(categoryId) ?? [];
        dataHeaders.forEach((header, headerIndex) => {
          if (existingForCategory.some((column) => column.name === header)) return;

          const baseKey = header || `Column ${headerIndex + 1}`;
          let key = baseKey;
          let suffix = 2;
          const usedKeys = new Set([
            ...existingForCategory.map((column) => column.key),
            ...columnPayload.filter((column) => column.category_id === categoryId).map((column) => column.key)
          ]);
          while (usedKeys.has(key)) {
            key = `${baseKey} ${suffix}`;
            suffix += 1;
          }

          columnPayload.push({
            category_id: categoryId,
            name: header,
            key,
            type: inferColumnType(header),
            position: existingForCategory.length + headerIndex,
            required: false
          });
        });
      });

      setImportStatus((current) => ({
        ...current,
        message: "Creating missing table columns...",
        columns: columnPayload.length
      }));

      const createdColumns: TableColumn[] = [];
      for (const chunk of chunkArray(columnPayload, 500)) {
        const { data, error } = await supabase.from("table_columns").insert(chunk).select();
        if (error) throw error;
        createdColumns.push(...((data ?? []) as TableColumn[]));
      }

      const allImportColumns = [...knownColumns, ...createdColumns];
      const columnsByCategoryAndName = new Map<string, Map<string, TableColumn>>();
      allImportColumns.forEach((column) => {
        const categoryColumns = columnsByCategoryAndName.get(column.category_id) ?? new Map<string, TableColumn>();
        categoryColumns.set(column.name, column);
        columnsByCategoryAndName.set(column.category_id, categoryColumns);
      });

      const taskPayload = rows.map((row) => {
        const moduleName = String(row[moduleHeader] ?? "").trim();
        const componentName = String(row[componentHeader] ?? "").trim();
        const moduleItem = moduleByName.get(moduleName)!;
        const category = categoryByModuleAndName.get(`${moduleItem.id}::${componentName}`)!;
        const categoryColumns = columnsByCategoryAndName.get(category.id) ?? new Map<string, TableColumn>();
        const taskData: Record<string, string> = {};

        dataHeaders.forEach((header) => {
          const column = categoryColumns.get(header);
          if (column) taskData[column.key] = String(row[header] ?? "");
        });

        return {
          category_id: category.id,
          data: taskData,
          created_by: auth.user?.id,
          updated_by: auth.user?.id
        };
      });

      setImportStatus((current) => ({
        ...current,
        message: "Importing task rows..."
      }));

      let importedCount = 0;
      for (const chunk of chunkArray(taskPayload, 500)) {
        const { error } = await supabase.from("tasks").insert(chunk);
        if (error) throw error;
        importedCount += chunk.length;
        setImportStatus((current) => ({
          ...current,
          message: `Imported ${importedCount} of ${taskPayload.length} task rows...`
        }));
      }

      await refresh();
      const firstModuleName = firstMeaningfulRow ? String(firstMeaningfulRow[moduleHeader] ?? "").trim() : moduleNames[0];
      const firstComponentName = firstMeaningfulRow
        ? String(firstMeaningfulRow[componentHeader] ?? "").trim()
        : categoryPairs[0]?.componentName;
      const firstModule = moduleByName.get(firstModuleName);
      const firstImportedCategory = firstModule ? categoryByModuleAndName.get(`${firstModule.id}::${firstComponentName}`) : undefined;
      if (firstModule) setActiveModuleId(firstModule.id);
      if (firstImportedCategory) setActiveCategoryId(firstImportedCategory.id);
      setImportStatus({
        active: true,
        message: `Imported ${rows.length} task${rows.length === 1 ? "" : "s"} into ${moduleNames.length} module${moduleNames.length === 1 ? "" : "s"}.`,
        rows: rows.length,
        categories: missingCategoryPairs.length,
        columns: columnPayload.length
      });
      window.setTimeout(() => {
        setImportStatus((current) => ({ ...current, active: false }));
      }, 3500);
    } catch (error) {
      setImportStatus({
        active: true,
        message: error instanceof Error ? error.message : "CSV import failed.",
        rows: 0,
        categories: 0,
        columns: 0
      });
    } finally {
      setImporting(false);
    }
  }

  const tableColumns = useMemo<ColumnDef<TaskRow>[]>(() => {
    const dataColumns: ColumnDef<TaskRow>[] = activeColumns.map((column) => ({
      accessorFn: (row) => formatValue(row.data[column.key]),
      id: column.key,
      header: () => (
        <button className="inline-flex items-center gap-1" type="button">
          {column.name}
          <ArrowDownUp className="h-3 w-3" />
        </button>
      ),
      cell: ({ row }) => {
        const task = row.original;
        const value = getDraftValue(task, column.key);
        if (column.type === "status") {
          return (
            <Select value={value} disabled={task.is_readonly} onChange={(event) => updateTaskDraft(task.id, column.key, event.target.value)}>
              <option value="">Unset</option>
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Blocked">Blocked</option>
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
            </Select>
          );
        }
        if (column.type === "priority") {
          return (
            <Select value={value} disabled={task.is_readonly} onChange={(event) => updateTaskDraft(task.id, column.key, event.target.value)}>
              <option value="">Unset</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </Select>
          );
        }
        return (
          <Input
            type={column.type === "date" ? "date" : "text"}
            value={value}
            disabled={task.is_readonly}
            onChange={(event) => updateTaskDraft(task.id, column.key, event.target.value)}
          />
        );
      }
    }));

    dataColumns.push({
      id: "comments",
      header: "Comments",
      cell: ({ row }) => {
        const count = comments.filter((comment) => comment.task_id === row.original.id).length;
        return (
          <Button size="sm" variant="outline" onClick={() => setCommentTask(row.original)}>
            <MessageSquarePlus className="mr-2 h-4 w-4" />
            {count}
          </Button>
        );
      }
    });

    dataColumns.push({
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button size="sm" variant={hasTaskDraft(row.original) ? "default" : "outline"} disabled={row.original.is_readonly || !hasTaskDraft(row.original)} onClick={() => saveTask(row.original)}>
            <Save className="mr-2 h-4 w-4" />
            Save
          </Button>
          <Button size="icon" variant="ghost" aria-label="Delete task" disabled={row.original.is_readonly} onClick={() => deleteTask(row.original.id)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )
    });

    return dataColumns;
  }, [activeColumns, comments, taskDrafts]);

  const table = useReactTable({
    data: activeTasks,
    columns: tableColumns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel()
  });

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground">
              <LayoutDashboard className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-semibold">QA Task Manager</h1>
              <p className="text-sm text-muted-foreground">{userEmail}</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            <Select
              className="w-44"
              value={activeReleaseId}
              onChange={(event) => {
                void switchRelease(event.target.value);
              }}
            >
              {releases.map((release) => (
                <option key={release.id} value={release.id}>
                  {release.name}
                </option>
              ))}
            </Select>
            <Button variant="outline" onClick={() => setReleaseOpen((open) => !open)}>
              <Plus className="mr-2 h-4 w-4" />
              Release
            </Button>
            {isOwner ? (
              <a className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted" href="/admin">
                <UserCog className="mr-2 h-4 w-4" />
                Admin
              </a>
            ) : null}
            <a className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted" href="/activity">
              <History className="mr-2 h-4 w-4" />
              Activity
            </a>
            <a className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted" href="/account">
              <Settings className="mr-2 h-4 w-4" />
              Account
            </a>
            <Button variant="outline" onClick={signOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </nav>
        </div>
      </header>

      {releaseOpen ? (
        <section className="border-b bg-white">
          <form onSubmit={createRelease} className="mx-auto grid max-w-7xl gap-3 px-6 py-4 md:grid-cols-[220px_1fr_auto_auto_auto] md:items-end">
            <div className="space-y-2">
              <Label>Release name</Label>
              <Input value={releaseName} onChange={(event) => setReleaseName(event.target.value)} placeholder="Release 3.53.0" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={releaseDescription} onChange={(event) => setReleaseDescription(event.target.value)} />
            </div>
            <label className="flex h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={copyPreviousRelease}
                disabled={!activeReleaseId}
                onChange={(event) => setCopyPreviousRelease(event.target.checked)}
              />
              Copy current release read-only
            </label>
            <Button disabled={creatingRelease || !releaseName.trim()}>
              <Save className="mr-2 h-4 w-4" />
              {creatingRelease ? "Creating..." : "Create"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setReleaseOpen(false)}>
              Cancel
            </Button>
          </form>
        </section>
      ) : null}

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-4">
          <section className="rounded-lg border bg-white">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="font-semibold">Modules</h2>
              <Button size="icon" variant="ghost" aria-label="Add module" disabled={!activeReleaseId} onClick={() => setModuleOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-[420px] space-y-1 overflow-auto p-2">
              {modules.map((item) => (
                <button
                  key={item.id}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${item.id === activeModuleId ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  onClick={() => setActiveModuleId(item.id)}
                  type="button"
                >
                  <span className="block font-medium">{item.name}</span>
                  {item.description ? <span className="block truncate text-xs opacity-75">{item.description}</span> : null}
                </button>
              ))}
              {!modules.length && !loading ? <p className="p-3 text-sm text-muted-foreground">Create the first module.</p> : null}
            </div>
            {moduleOpen ? (
              <form onSubmit={createModule} className="space-y-3 border-t p-3">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={moduleName} onChange={(event) => setModuleName(event.target.value)} />
                  {moduleName && moduleName.trim().length < 2 ? <p className="text-sm text-red-700">Module name is required.</p> : null}
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={moduleDescription} onChange={(event) => setModuleDescription(event.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm">
                    <Save className="mr-2 h-4 w-4" />
                    Save
                  </Button>
                  <Button size="sm" type="button" variant="outline" onClick={() => setModuleOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : null}
          </section>

          <section className="rounded-lg border bg-white">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <History className="h-4 w-4" />
              <h2 className="font-semibold">Activity</h2>
            </div>
            <div className="max-h-[360px] space-y-3 overflow-auto p-4">
              {activity.map((item) => (
                <div key={item.id} className="border-b pb-3 last:border-0">
                  <p className="text-sm">{item.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.profiles?.full_name || item.profiles?.email || "System"} - {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="min-w-0 space-y-4">
          <div className="rounded-lg border bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <div>
                <h2 className="text-lg font-semibold">{activeModule?.name ?? "No module selected"}</h2>
                <p className="text-sm text-muted-foreground">
                  {activeRelease?.name ? `${activeRelease.name} - ` : ""}
                  {activeModule?.description ?? "Shared QA categories and task tables."}
                  {activeModule?.is_readonly ? " - read-only copy" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setCategoryOpen(true)} disabled={!activeModuleId || Boolean(activeModule?.is_readonly)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Category
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setColumnOpen(true)}
                  disabled={!activeCategoryId || Boolean(categories.find((item) => item.id === activeCategoryId)?.is_readonly)}
                >
                  <Columns3 className="mr-2 h-4 w-4" />
                  Column
                </Button>
                <Button variant="outline" onClick={exportCsv} disabled={!activeTasks.length}>
                  <Download className="mr-2 h-4 w-4" />
                  CSV
                </Button>
                <label className={`inline-flex h-9 cursor-pointer items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted ${importing ? "pointer-events-none opacity-50" : ""}`}>
                  <Upload className="mr-2 h-4 w-4" />
                  {importing ? "Importing..." : "Import CSV"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    disabled={importing}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void importCsv(file);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
                <Button variant="outline" onClick={() => activeModule && renameModule(activeModule)} disabled={!activeModule || activeModule.is_readonly}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Module
                </Button>
                <Button variant="destructive" onClick={() => deleteModule(activeModuleId)} disabled={!activeModuleId || Boolean(activeModule?.is_readonly)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Module
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
              {activeCategories.map((category) => (
                <button
                  key={category.id}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${category.id === activeCategoryId ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"}`}
                  type="button"
                  onClick={() => setActiveCategoryId(category.id)}
                >
                  {category.name}
                </button>
              ))}
              {activeCategoryId ? (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Rename category"
                    disabled={Boolean(activeCategories.find((item) => item.id === activeCategoryId)?.is_readonly)}
                    onClick={() => {
                      const category = activeCategories.find((item) => item.id === activeCategoryId);
                      if (category) renameCategory(category);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete category"
                    disabled={Boolean(activeCategories.find((item) => item.id === activeCategoryId)?.is_readonly)}
                    onClick={() => deleteCategory(activeCategoryId)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              ) : null}
            </div>

            {categoryOpen ? (
              <form onSubmit={createCategory} className="flex flex-wrap items-end gap-3 border-b bg-muted/35 px-4 py-3">
                <div className="min-w-60 space-y-2">
                  <Label>Category name</Label>
                  <Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
                </div>
                <Button size="sm">
                  <Save className="mr-2 h-4 w-4" />
                  Save
                </Button>
                <Button size="sm" type="button" variant="outline" onClick={() => setCategoryOpen(false)}>
                  Cancel
                </Button>
              </form>
            ) : null}

            {columnOpen ? (
              <form onSubmit={createColumn} className="grid gap-3 border-b bg-muted/35 px-4 py-3 md:grid-cols-[1fr_180px_auto_auto_auto] md:items-end">
                <div className="space-y-2">
                  <Label>Column name</Label>
                  <Input value={columnName} onChange={(event) => setColumnName(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={columnType} onChange={(event) => setColumnType(event.target.value as TableColumn["type"])}>
                    <option value="text">Text</option>
                    <option value="status">Status</option>
                    <option value="priority">Priority</option>
                    <option value="date">Date</option>
                    <option value="owner">Owner</option>
                  </Select>
                </div>
                <label className="flex h-9 items-center gap-2 text-sm">
                  <input type="checkbox" checked={columnRequired} onChange={(event) => setColumnRequired(event.target.checked)} />
                  Required
                </label>
                <Button size="sm">
                  <Save className="mr-2 h-4 w-4" />
                  Save
                </Button>
                <Button size="sm" type="button" variant="outline" onClick={() => setColumnOpen(false)}>
                  Cancel
                </Button>
              </form>
            ) : null}

            {importStatus.active ? (
              <div className="border-b bg-cyan-50 px-4 py-3 text-sm text-cyan-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{importStatus.message}</p>
                  {importing ? (
                    <span className="h-2 w-32 overflow-hidden rounded-full bg-cyan-100">
                      <span className="block h-full w-2/3 animate-pulse rounded-full bg-primary" />
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs">
                  Rows: {importStatus.rows} | New categories: {importStatus.categories} | New columns: {importStatus.columns}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <Input
                className="max-w-xs"
                placeholder="Filter tasks..."
                value={globalFilter}
                onChange={(event) => setGlobalFilter(event.target.value)}
              />
              <Button
                onClick={addTask}
                disabled={!activeCategoryId || !activeColumns.length || Boolean(categories.find((item) => item.id === activeCategoryId)?.is_readonly)}
              >
                <Plus className="mr-2 h-4 w-4" />
                Task
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} onClick={header.column.getToggleSortingHandler()} className="min-w-40 cursor-pointer">
                          {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {!table.getRowModel().rows.length ? (
                    <TableRow>
                      <TableCell colSpan={tableColumns.length} className="h-24 text-center text-muted-foreground">
                        {loading ? "Loading..." : "No tasks in this category."}
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between border-t px-4 py-3">
              <p className="text-sm text-muted-foreground">
                Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount() || 1}
              </p>
              <div className="flex gap-2">
                <Button size="icon" variant="outline" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {activeColumns.length ? (
            <section className="rounded-lg border bg-white p-4">
              <h3 className="mb-3 font-semibold">Column Configuration</h3>
              <div className="flex flex-wrap gap-2">
                {activeColumns.map((column) => (
                  <span key={column.id} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                    {column.name}
                    <span className="text-xs text-muted-foreground">{column.type}</span>
                    <button aria-label={`Rename ${column.name}`} disabled={column.is_readonly} onClick={() => renameColumn(column)} type="button">
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                    <button aria-label={`Delete ${column.name}`} disabled={column.is_readonly} onClick={() => deleteColumn(column.id)} type="button">
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          {commentTask ? (
            <section className="rounded-lg border bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold">Task Comments</h3>
                <Button size="sm" type="button" variant="outline" onClick={() => setCommentTask(null)}>
                  Close
                </Button>
              </div>
              <div className="mb-4 max-h-56 space-y-3 overflow-auto rounded-md border p-3">
                {comments.filter((comment) => comment.task_id === commentTask.id).map((comment) => (
                  <div key={comment.id} className="border-b pb-2 last:border-0">
                    <p className="text-sm">{comment.body}</p>
                    <p className="text-xs text-muted-foreground">
                      {comment.profiles?.full_name || comment.profiles?.email || "User"} - {new Date(comment.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
                {!comments.some((comment) => comment.task_id === commentTask.id) ? (
                  <p className="text-sm text-muted-foreground">No comments yet.</p>
                ) : null}
              </div>
              <form onSubmit={addComment} className="space-y-3">
                <Textarea
                  value={commentBody}
                  disabled={commentTask.is_readonly}
                  onChange={(event) => setCommentBody(event.target.value)}
                  placeholder={commentTask.is_readonly ? "Read-only release copy" : "Add a comment..."}
                />
                <Button disabled={commentTask.is_readonly}>
                  <MessageSquarePlus className="mr-2 h-4 w-4" />
                  Add comment
                </Button>
              </form>
            </section>
          ) : null}
        </section>
      </div>
    </main>
  );
}
