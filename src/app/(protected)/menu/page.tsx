"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { Category, MenuItem } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { Button, Card, EmptyState, ErrorBanner, Input, Label, Modal, PageHeader, Select, Spinner, Table, Td, Th } from "@/components/ui";
import { Circle, Search } from "lucide-react";
import Badge from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";

export default function MenuPage() {
  const { show } = useToast();
  const confirm = useConfirm();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | "all">("all");
  const [search, setSearch] = useState("");

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [form, setForm] = useState({ name: "", price: "", description: "", categoryId: "", isVeg: true });
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [cats, its] = await Promise.all([
        api.get<Category[]>("/api/admin/categories"),
        api.get<MenuItem[]>("/api/admin/menu-items")
      ]);
      setCategories(cats);
      setItems(its);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load menu");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createCategory(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const cat = await api.post<Category>("/api/admin/categories", { name: categoryName });
      setCategories((prev) => [...prev, cat]);
      setCategoryModalOpen(false);
      setCategoryName("");
      show(`Category "${cat.name}" created`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to create category";
      setError(msg);
      show(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  function openNewItem() {
    setEditingItem(null);
    setForm({ name: "", price: "", description: "", categoryId: "", isVeg: true });
    setImageFile(null);
    setImagePreview(null);
    setItemModalOpen(true);
  }

  function openEditItem(item: MenuItem) {
    setEditingItem(item);
    setForm({
      name: item.name,
      price: String(item.price),
      description: item.description || "",
      categoryId: item.category_id || "",
      isVeg: item.is_veg
    });
    setImageFile(null);
    setImagePreview(item.image_url ? `${api.uploadUrl(item.image_url)}` : null);
    setItemModalOpen(true);
  }

  function onPickImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function uploadImageFor(itemId: string) {
    if (!imageFile) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", imageFile);
      const updated = await api.post<MenuItem>(`/api/admin/menu-items/${itemId}/image`, fd, { isForm: true });
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to upload image");
    } finally {
      setUploadingImage(false);
    }
  }

  async function saveItem(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      name: form.name,
      price: Number(form.price),
      description: form.description || undefined,
      categoryId: form.categoryId || undefined,
      isVeg: form.isVeg
    };
    try {
      let itemId: string;
      if (editingItem) {
        const updated = await api.patch<MenuItem>(`/api/admin/menu-items/${editingItem.id}`, payload);
        setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
        itemId = updated.id;
      } else {
        const created = await api.post<MenuItem>("/api/admin/menu-items", payload);
        setItems((prev) => [...prev, created]);
        itemId = created.id;
      }
      if (imageFile) await uploadImageFor(itemId);
      setItemModalOpen(false);
      show(editingItem ? "Item updated" : "Item created");
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to save item";
      setError(msg);
      show(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(item: MenuItem) {
    try {
      const updated = await api.patch<MenuItem>(`/api/admin/menu-items/${item.id}/availability`, {
        isAvailable: !item.is_available
      });
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      show(updated.is_available ? `${updated.name} marked available` : `${updated.name} marked unavailable`, "info");
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to update availability";
      setError(msg);
      show(msg, "error");
    }
  }

  async function deleteItem(item: MenuItem) {
    const ok = await confirm({
      title: "Delete menu item",
      message: `Delete "${item.name}"? This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true
    });
    if (!ok) return;
    try {
      await api.del(`/api/admin/menu-items/${item.id}`);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      show(`"${item.name}" deleted`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to delete item";
      setError(msg);
      show(msg, "error");
    }
  }

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => activeCategory === "all" || i.category_id === activeCategory)
      .filter((i) => !q || i.name.toLowerCase().includes(q) || i.description?.toLowerCase().includes(q));
  }, [items, activeCategory, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu"
        subtitle={`${visibleItems.length} of ${items.length} items across ${categories.length} categories`}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setCategoryModalOpen(true)}>
              + Category
            </Button>
            <Button onClick={openNewItem}>+ Menu item</Button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveCategory("all")}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            activeCategory === "all"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200"
              : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setActiveCategory(c.id)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              activeCategory === c.id
                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {c.name}
          </button>
        ))}
        <div className="relative ml-auto w-56">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items…" className="pl-8" />
        </div>
      </div>

      <Card>
        {visibleItems.length === 0 ? (
          <EmptyState message={items.length === 0 ? "No menu items yet" : "No items match your search"} />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Image</Th>
                <Th>Name</Th>
                <Th>Price</Th>
                <Th>Type</Th>
                <Th>Status</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td>
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={api.uploadUrl(item.image_url)}
                        alt={item.name}
                        className="h-10 w-10 rounded-lg object-cover border border-gray-100"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-gray-100" />
                    )}
                  </Td>
                  <Td>
                    <p className="font-medium text-gray-900">{item.name}</p>
                    {item.description && <p className="text-xs text-gray-400">{item.description}</p>}
                  </Td>
                  <Td>{formatCurrency(item.price)}</Td>
                  <Td>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        item.is_veg ? "text-green-600" : "text-red-500"
                      }`}
                    >
                      <Circle size={9} fill="currentColor" strokeWidth={0} />
                      {item.is_veg ? "Veg" : "Non-veg"}
                    </span>
                  </Td>
                  <Td>
                    <button onClick={() => toggleAvailability(item)}>
                      <Badge status={item.is_available ? "completed" : "cancelled"} label={item.is_available ? "available" : "unavailable"} />
                    </button>
                  </Td>
                  <Td right>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" onClick={() => openEditItem(item)}>
                        Edit
                      </Button>
                      <Button variant="danger" onClick={() => deleteItem(item)}>
                        Delete
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={categoryModalOpen} onClose={() => setCategoryModalOpen(false)} title="New category">
        <form onSubmit={createCategory} className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} required autoFocus />
          </div>
          <Button type="submit" className="w-full" loading={saving}>
            Create category
          </Button>
        </form>
      </Modal>

      <Modal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title={editingItem ? "Edit item" : "New item"}>
        <form onSubmit={saveItem} className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required autoFocus />
          </div>
          <div>
            <Label>Description</Label>
            <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Price</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isVeg}
              onChange={(e) => setForm((f) => ({ ...f, isVeg: e.target.checked }))}
            />
            Vegetarian
          </label>
          <div>
            <Label>Photo</Label>
            <div className="flex items-center gap-3">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imagePreview} alt="Preview" className="h-14 w-14 rounded-lg object-cover border border-gray-100" />
              ) : (
                <div className="h-14 w-14 rounded-lg bg-gray-100" />
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onPickImage}
                className="text-xs text-gray-500 file:mr-3 file:rounded-lg file:border file:border-gray-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-50"
              />
            </div>
          </div>
          <Button type="submit" className="w-full" loading={saving || uploadingImage}>
            {editingItem ? "Save changes" : "Create item"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
