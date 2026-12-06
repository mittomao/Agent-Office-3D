import {
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  Maximize2,
  Pencil,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { bundleHtmlPreview } from "../../utils/bundleHtmlPreview";
import { copyMarkdownAsRichText, exportDocumentToPdf } from "../../utils/exportDocument";
import { MarkdownPreview } from "./MarkdownPreview";

interface WorkspaceFileItem {
  path: string;
  sizeBytes: number;
  updatedAt: string;
}

interface TreeFolderNode {
  name: string;
  fullPath: string;
  folders: TreeFolderNode[];
  files: WorkspaceFileItem[];
  totalFiles: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isHtmlFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return lower.endsWith(".html") || lower.endsWith(".htm");
}

function isMarkdownFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return lower.endsWith(".md") || lower.endsWith(".markdown");
}

function getBaseName(filePath: string): string {
  const idx = filePath.lastIndexOf("/");
  return idx === -1 ? filePath : filePath.slice(idx + 1);
}

function buildFileTree(items: readonly WorkspaceFileItem[]): {
  folders: TreeFolderNode[];
  rootFiles: WorkspaceFileItem[];
  allFolderPaths: string[];
} {
  interface MutableFolder {
    name: string;
    fullPath: string;
    folderMap: Map<string, MutableFolder>;
    files: WorkspaceFileItem[];
  }

  const rootMap = new Map<string, MutableFolder>();
  const rootFiles: WorkspaceFileItem[] = [];
  const allFolderPaths: string[] = [];

  for (const item of items) {
    const parts = item.path.split("/").filter(Boolean);
    if (parts.length <= 1) {
      rootFiles.push(item);
      continue;
    }

    let currentMap = rootMap;
    let currentPath = "";
    for (let i = 0; i < parts.length - 1; i += 1) {
      const seg = parts[i];
      if (!seg) continue;
      currentPath = currentPath ? `${currentPath}/${seg}` : seg;
      let folder = currentMap.get(seg);
      if (!folder) {
        folder = {
          name: seg,
          fullPath: currentPath,
          folderMap: new Map(),
          files: [],
        };
        currentMap.set(seg, folder);
        allFolderPaths.push(currentPath);
      }
      if (i === parts.length - 2) {
        folder.files.push(item);
      }
      currentMap = folder.folderMap;
    }
  }

  const finalize = (node: MutableFolder): TreeFolderNode => {
    const childFolders = Array.from(node.folderMap.values())
      .map(finalize)
      .sort((a, b) => a.name.localeCompare(b.name));
    const sortedFiles = [...node.files].sort((a, b) => a.path.localeCompare(b.path));
    const totalFiles =
      sortedFiles.length + childFolders.reduce((sum, f) => sum + f.totalFiles, 0);
    return {
      name: node.name,
      fullPath: node.fullPath,
      folders: childFolders,
      files: sortedFiles,
      totalFiles,
    };
  };

  const folders = Array.from(rootMap.values())
    .map(finalize)
    .sort((a, b) => a.name.localeCompare(b.name));

  rootFiles.sort((a, b) => a.path.localeCompare(b.path));
  if (rootFiles.length > 0) {
    allFolderPaths.push("__root__");
  }

  return { folders, rootFiles, allFolderPaths };
}

export function WorkspaceExplorer() {
  const [items, setItems] = useState<WorkspaceFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set());
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [bundledHtml, setBundledHtml] = useState<string | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"preview" | "source">("preview");
  const [copied, setCopied] = useState(false);
  const [copiedRich, setCopiedRich] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [fullscreenHtml, setFullscreenHtml] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/workspace/files");
      if (!res.ok) throw new Error("Không thể tải danh sách tệp");
      const data = (await res.json()) as {
        files?: string[];
        items?: WorkspaceFileItem[];
      };
      if (Array.isArray(data.items)) {
        setItems(data.items);
      } else if (Array.isArray(data.files)) {
        setItems(
          data.files.map((p) => ({ path: p, sizeBytes: 0, updatedAt: new Date().toISOString() })),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải Workspace");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (!selectedPath || fileContent === null || !isHtmlFile(selectedPath)) {
      setBundledHtml(null);
      return;
    }
    let active = true;
    setBundledHtml(null);
    void bundleHtmlPreview(selectedPath, fileContent).then((bundled) => {
      if (active) setBundledHtml(bundled);
    });
    return () => {
      active = false;
    };
  }, [selectedPath, fileContent]);

  const openFile = useCallback(async (filePath: string) => {
    setSelectedPath(filePath);
    setConfirmDelete(false);
    setIsEditing(false);
    setSavedNotice(false);
    setFileLoading(true);
    setFileContent(null);
    setViewMode(isHtmlFile(filePath) || isMarkdownFile(filePath) ? "preview" : "source");
    try {
      const res = await apiFetch(`/workspace/file?path=${encodeURIComponent(filePath)}`);
      if (!res.ok) throw new Error("Không thể đọc nội dung tệp");
      const data = (await res.json()) as { content?: string };
      setFileContent(data.content ?? "");
    } catch (err) {
      setFileContent(err instanceof Error ? err.message : "Lỗi đọc tệp");
    } finally {
      setFileLoading(false);
    }
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredItems = useMemo(() => {
    if (!normalizedQuery) return items;
    return items.filter((item) => item.path.toLowerCase().includes(normalizedQuery));
  }, [items, normalizedQuery]);

  const tree = useMemo(() => buildFileTree(filteredItems), [filteredItems]);

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
  };

  const allExpanded =
    tree.allFolderPaths.length > 0 &&
    tree.allFolderPaths.every((p) => expandedFolders.has(p));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedFolders(new Set());
    } else {
      setExpandedFolders(new Set(tree.allFolderPaths));
    }
  };

  const selectedItem = items.find((i) => i.path === selectedPath) ?? null;

  const handleCopy = async () => {
    if (fileContent === null) return;
    await navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 1500);
  };

  const handleCopyRichText = async () => {
    if (fileContent === null) return;
    await copyMarkdownAsRichText(fileContent);
    setCopiedRich(true);
    setTimeout(() => {
      setCopiedRich(false);
    }, 1500);
  };

  const handleDownloadSingle = () => {
    if (!selectedPath || fileContent === null) return;
    const blob = new Blob([fileContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = getBaseName(selectedPath);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenHtmlNewTab = () => {
    if (fileContent === null) return;
    const htmlToOpen = bundledHtml ?? fileContent;
    const blob = new Blob([htmlToOpen], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60_000);
  };

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    setError(null);
    try {
      const res = await apiFetch("/workspace/download?name=agent-office-workspace");
      if (!res.ok) throw new Error("Không thể tạo gói ZIP");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "agent-office-workspace.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải gói ZIP");
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleSaveInlineEdit = async () => {
    if (!selectedPath || savingEdit) return;
    setSavingEdit(true);
    setError(null);
    try {
      const res = await apiFetch("/workspace/file", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: selectedPath, content: editDraft }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Không thể lưu thay đổi");
      }
      setFileContent(editDraft);
      setIsEditing(false);
      setSavedNotice(true);
      setTimeout(() => {
        setSavedNotice(false);
      }, 2000);
      if (isHtmlFile(selectedPath) || isMarkdownFile(selectedPath)) {
        setViewMode("preview");
      }
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu tệp");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setError(null);
    let lastUploadedPath: string | null = null;
    try {
      for (const file of Array.from(fileList).slice(0, 10)) {
        if (file.size > 500_000) {
          setError(`Tệp "${file.name}" vượt quá giới hạn 500 KB.`);
          continue;
        }
        const safeName =
          file.name
            .replace(/[/\\:*?"<>|\0]/g, "-")
            .replace(/\s+/g, "-")
            .trim() || "tai-lieu.txt";
        const targetPath = `tai-lieu/${safeName}`;
        const content = await file.text();
        const res = await apiFetch("/workspace/file", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: targetPath, content }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error ?? `Không thể tải lên "${file.name}"`);
        }
        lastUploadedPath = targetPath;
      }
      await loadFiles();
      if (lastUploadedPath) {
        setExpandedFolders((prev) => new Set([...prev, "tai-lieu"]));
        await openFile(lastUploadedPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải tệp lên");
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedPath) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await apiFetch(`/workspace/file?path=${encodeURIComponent(selectedPath)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Không thể xóa tệp");
      setSelectedPath(null);
      setFileContent(null);
      setConfirmDelete(false);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi xóa tệp");
    } finally {
      setDeleting(false);
    }
  };

  const renderFileRow = (item: WorkspaceFileItem, depth: number) => {
    const active = selectedPath === item.path;
    const isHtml = isHtmlFile(item.path);
    return (
      <button
        key={item.path}
        type="button"
        onClick={() => {
          void openFile(item.path);
        }}
        style={{ paddingLeft: `${String(12 + depth * 14)}px` }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border py-1.5 pr-2.5 text-left text-xs transition ${
          active
            ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-white"
            : "border-transparent bg-transparent text-slate-300 hover:border-slate-800 hover:bg-[#0F141B]/80 hover:text-white"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {isHtml ? (
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#5BD68A]" aria-hidden="true" />
          ) : (
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#4C8DF6]" aria-hidden="true" />
          )}
          <span className="truncate font-mono text-[11px]">{getBaseName(item.path)}</span>
        </span>
        <span className="shrink-0 font-mono text-[10px] text-slate-500">
          {formatBytes(item.sizeBytes)}
        </span>
      </button>
    );
  };

  const renderFolderNode = (node: TreeFolderNode, depth: number) => {
    const isOpen = normalizedQuery.length > 0 || expandedFolders.has(node.fullPath);
    return (
      <div key={node.fullPath} className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            toggleFolder(node.fullPath);
          }}
          aria-expanded={isOpen}
          style={{ paddingLeft: `${String(8 + depth * 14)}px` }}
          className="flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2.5 text-left text-xs font-medium text-slate-200 transition hover:bg-[#0F141B]"
        >
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          )}
          {isOpen ? (
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
          ) : (
            <Folder className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
          )}
          <span className="truncate">{node.name}</span>
          <span className="ml-auto rounded bg-[#0F141B] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {node.totalFiles}
          </span>
        </button>

        {isOpen && (
          <div className="space-y-0.5 border-l border-slate-800/80 ml-3 pl-1">
            {node.folders.map((child) => renderFolderNode(child, depth + 1))}
            {node.files.map((file) => renderFileRow(file, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const rootOpen = normalizedQuery.length > 0 || expandedFolders.has("__root__");
  const canPreview =
    selectedPath !== null && (isHtmlFile(selectedPath) || isMarkdownFile(selectedPath));

  return (
    <section className="flex h-full flex-col overflow-hidden bg-[#0F141B] p-6 text-slate-100">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FolderOpen className="h-5 w-5 text-[#4C8DF6]" aria-hidden="true" />
            <span>Workspace</span>
          </h2>
          <p className="text-xs text-slate-400">
            Duyệt cấu trúc thư mục, xem trước, tải từng tệp hoặc xuất trọn bộ kết quả (.zip).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept=".txt,.md,.csv,.json,.html,.htm,.css,.js,.ts,.xml,.yaml,.yml"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
            }}
            className="hidden"
            aria-label="Tải tệp lên Workspace"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              uploadInputRef.current?.click();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#5BD68A] hover:text-[#5BD68A] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{uploading ? "Đang tải lên..." : "Tải tệp lên"}</span>
          </button>
          <button
            type="button"
            disabled={downloadingZip || items.length === 0}
            onClick={() => {
              void handleDownloadZip();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-[#6aa1fa] disabled:opacity-50"
          >
            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloadingZip ? "Đang nén..." : "Tải tất cả (.zip)"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadFiles();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#4C8DF6]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {/* 2-pane workspace layout */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
        {/* Left pane: collapsible folder tree */}
        <div className="flex min-h-0 flex-col rounded-2xl border border-slate-800 bg-[#1A212C] p-3.5 lg:col-span-4">
          <div className="mb-2.5 flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                placeholder="Tìm tên tệp hoặc thư mục..."
                aria-label="Tìm tệp trong workspace"
                className="w-full rounded-xl border border-slate-800 bg-[#0F141B] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-[#4C8DF6] focus:outline-none"
              />
            </div>
            {tree.allFolderPaths.length > 0 && !normalizedQuery && (
              <button
                type="button"
                onClick={toggleExpandAll}
                className="shrink-0 rounded-xl border border-slate-800 bg-[#0F141B] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
              >
                {allExpanded ? "Thu gọn" : "Mở hết"}
              </button>
            )}
          </div>

          <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span>Cấu trúc thư mục</span>
            <span className="font-mono">{filteredItems.length} tệp</span>
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Đang tải danh sách tệp...</div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-[#0F141B]/50 p-6 text-center text-xs text-slate-400">
                {items.length === 0
                  ? "Chưa có tệp nào trong workspace của bạn."
                  : "Không tìm thấy tệp phù hợp."}
              </div>
            ) : (
              <>
                {tree.folders.map((folder) => renderFolderNode(folder, 0))}

                {tree.rootFiles.length > 0 && (
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        toggleFolder("__root__");
                      }}
                      aria-expanded={rootOpen}
                      className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-200 transition hover:bg-[#0F141B]"
                    >
                      {rootOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      {rootOpen ? (
                        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      ) : (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      <span className="truncate">Thư mục gốc</span>
                      <span className="ml-auto rounded bg-[#0F141B] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {tree.rootFiles.length}
                      </span>
                    </button>
                    {rootOpen && (
                      <div className="ml-3 space-y-0.5 border-l border-slate-800/80 pl-1">
                        {tree.rootFiles.map((file) => renderFileRow(file, 0))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right pane: viewer */}
        <div className="flex min-h-0 flex-col rounded-2xl border border-slate-800 bg-[#1A212C] p-4 lg:col-span-8">
          {!selectedPath ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-slate-400">
              <FolderOpen className="mb-2 h-8 w-8 text-slate-600" aria-hidden="true" />
              <p className="font-medium text-slate-300">Mở một thư mục và chọn tệp để xem</p>
              <p className="mt-1 text-slate-500">
                Hỗ trợ xem trước trực tiếp trang HTML, tài liệu Markdown và mã nguồn.
              </p>
            </div>
          ) : (
            <>
              {/* File toolbar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-semibold text-[#4C8DF6]">
                    {selectedPath}
                  </div>
                  {selectedItem && (
                    <div className="text-[11px] text-slate-400">
                      {formatBytes(selectedItem.sizeBytes)} · Cập nhật{" "}
                      {new Date(selectedItem.updatedAt).toLocaleString("vi-VN")}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isEditing ? (
                    <>
                      <span className="rounded-md bg-[#5BD68A]/15 px-2 py-1 text-[10px] font-semibold text-[#5BD68A]">
                        Sửa trực tiếp · 0 token
                      </span>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => {
                          void handleSaveInlineEdit();
                        }}
                        className="flex items-center gap-1 rounded-lg bg-[#5BD68A] px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-[#72e09d] disabled:opacity-50"
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        <span>{savingEdit ? "Đang lưu..." : "Lưu thay đổi"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => {
                          setIsEditing(false);
                        }}
                        className="rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        Hủy
                      </button>
                    </>
                  ) : (
                    <>
                      {savedNotice && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#5BD68A]/15 px-2 py-1 text-[11px] font-medium text-[#5BD68A]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Đã lưu</span>
                        </span>
                      )}
                      {fileContent !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditDraft(fileContent);
                            setIsEditing(true);
                          }}
                          className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-[#5BD68A] hover:text-[#5BD68A]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {canPreview && (
                        <div className="flex rounded-lg border border-slate-700 bg-[#0F141B] p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode("preview");
                            }}
                            className={`flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
                              viewMode === "preview"
                                ? "bg-[#4C8DF6] text-slate-950"
                                : "text-slate-300"
                            }`}
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Xem trước</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode("source");
                            }}
                            className={`flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
                              viewMode === "source"
                                ? "bg-[#4C8DF6] text-slate-950"
                                : "text-slate-300"
                            }`}
                          >
                            <Code2 className="h-3 w-3" aria-hidden="true" />
                            <span>Mã nguồn</span>
                          </button>
                        </div>
                      )}

                  {isHtmlFile(selectedPath) && fileContent !== null && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setFullscreenHtml(true);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#4C8DF6]"
                      >
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                        <span>Toàn màn hình</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenHtmlNewTab}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#4C8DF6]"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Mở tab mới</span>
                      </button>
                    </>
                  )}

                  {canPreview && fileContent !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        exportDocumentToPdf(
                          selectedPath,
                          isHtmlFile(selectedPath) ? (bundledHtml ?? fileContent) : fileContent,
                          isHtmlFile(selectedPath) ? "html" : "markdown",
                        );
                      }}
                      title="Xuất PDF / In chuẩn A4"
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#4C8DF6]"
                    >
                      <Printer className="h-3 w-3" aria-hidden="true" />
                      <span>Xuất PDF</span>
                    </button>
                  )}

                  {isMarkdownFile(selectedPath) && fileContent !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyRichText();
                      }}
                      title="Sao chép giữ định dạng để dán thẳng vào Word / Google Docs / Gmail"
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#5BD68A]"
                    >
                      {copiedRich ? (
                        <Check className="h-3 w-3 text-[#5BD68A]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3 text-[#5BD68A]" aria-hidden="true" />
                      )}
                      <span>{copiedRich ? "Đã chép Docs" : "Chép Word/Docs"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy();
                    }}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#4C8DF6]"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-[#5BD68A]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{copied ? "Đã chép" : "Sao chép"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] text-slate-200 hover:border-[#4C8DF6]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Tải</span>
                  </button>

                  {confirmDelete ? (
                    <div className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-[11px]">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                          void handleDeleteSelected();
                        }}
                        className="font-semibold text-rose-300 hover:text-white disabled:opacity-50"
                      >
                        {deleting ? "Đang xóa..." : "Xác nhận xóa"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                        }}
                        className="ml-1 text-slate-400 hover:text-white"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(true);
                      }}
                      aria-label="Xóa tệp"
                      className="flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-950/20 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  )}
                    </>
                  )}
                </div>
              </div>

              {/* Content area */}
              <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-800 bg-[#0F141B]">
                {fileLoading ? (
                  <div className="p-6 text-center text-xs text-slate-400">Đang đọc tệp...</div>
                ) : isEditing ? (
                  <textarea
                    value={editDraft}
                    onChange={(e) => {
                      setEditDraft(e.target.value);
                    }}
                    aria-label={`Chỉnh sửa nội dung ${selectedPath}`}
                    className="h-full min-h-[420px] w-full resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-100 outline-none"
                  />
                ) : fileContent === null ? null : viewMode === "preview" &&
                  isHtmlFile(selectedPath) ? (
                  <iframe
                    title={`Xem trước ${selectedPath}`}
                    srcDoc={bundledHtml ?? fileContent}
                    sandbox="allow-scripts"
                    className="h-full min-h-[420px] w-full bg-white"
                  />
                ) : viewMode === "preview" && isMarkdownFile(selectedPath) ? (
                  <div className="p-4">
                    <MarkdownPreview content={fileContent} />
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap break-words p-4 font-mono text-xs text-slate-200">
                    {fileContent}
                  </pre>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen HTML Preview */}
      {fullscreenHtml && selectedPath && fileContent !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem toàn màn hình ${selectedPath}`}
          className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-[#0F141B]/95 p-4 backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#4C8DF6]">{selectedPath}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenHtmlNewTab}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2.5 py-1.5 text-xs text-slate-200 hover:border-[#4C8DF6]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở tab mới</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFullscreenHtml(false);
                }}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2.5 py-1.5 text-xs text-slate-200 hover:border-rose-500"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đóng</span>
              </button>
            </div>
          </div>
          <iframe
            title={`Toàn màn hình ${selectedPath}`}
            srcDoc={bundledHtml ?? fileContent}
            sandbox="allow-scripts"
            className="flex-1 rounded-xl border border-slate-800 bg-white"
          />
        </div>
      )}
    </section>
  );
}
