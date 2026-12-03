import { AlertCircle, ImagePlus, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { AdminProduct, AdminVariantStock, Category } from '../../types/store';

interface AdminProductFormModalProps {
  isOpen: boolean;
  token: string;
  product: AdminProduct | null;
  categories: Category[];
  regions: Array<{ id: number; slug: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}

export function AdminProductFormModal({
  isOpen,
  token,
  product,
  categories,
  regions,
  onClose,
  onSaved,
}: AdminProductFormModalProps) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('149.90');
  const [imageUrl, setImageUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [variants, setVariants] = useState<AdminVariantStock[]>([]);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildEmptyStockMap = (): Record<number, { quantity: number; isAvailable: boolean }> => {
    const map: Record<number, { quantity: number; isAvailable: boolean }> = {};
    for (const r of regions) {
      map[r.id] = { quantity: 10, isAvailable: true };
    }
    return map;
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (product) {
      setName(product.name);
      setCategoryId(product.categoryId);
      setDescription(product.description);
      setPrice(String(product.price));
      setImageUrl(product.imageUrl);
      setIsFeatured(product.isFeatured);
      setIsActive(product.isActive);
      setLowStockThreshold(String(product.lowStockThreshold));
      setVariants(
        product.variants.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          isActive: v.isActive,
          stockByRegion: { ...v.stockByRegion },
        }))
      );
    } else {
      setName('');
      setCategoryId(categories[0]?.id ?? 1);
      setDescription('');
      setPrice('149.90');
      setImageUrl('');
      setIsFeatured(false);
      setIsActive(true);
      setLowStockThreshold('5');
      setVariants([
        {
          name: 'Padrão',
          sku: '',
          isActive: true,
          stockByRegion: buildEmptyStockMap(),
        },
      ]);
    }
  }, [isOpen, product, categories, regions]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const res = await api.uploadProductImage(token, file);
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar fotografia.');
    } finally {
      setUploading(false);
    }
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        name: '',
        sku: '',
        isActive: true,
        stockByRegion: buildEmptyStockMap(),
      },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const updateVariantField = (index: number, field: 'name' | 'sku' | 'isActive', value: string | boolean) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === index ? { ...v, [field]: value } : v))
    );
  };

  const updateVariantRegionStock = (
    index: number,
    regionId: number,
    field: 'quantity' | 'isAvailable',
    value: number | boolean
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== index) return v;
        const current = v.stockByRegion[regionId] ?? { quantity: 0, isAvailable: false };
        const updated = { ...current, [field]: value };
        if (field === 'quantity' && Number(value) > 0 && current.quantity === 0) {
          updated.isAvailable = true;
        }
        return {
          ...v,
          stockByRegion: {
            ...v.stockByRegion,
            [regionId]: updated,
          },
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!imageUrl) {
      setError('Envie uma fotografia do produto antes de salvar.');
      return;
    }

    const payload = {
      name: name.trim(),
      categoryId: Number(categoryId),
      description: description.trim(),
      price: Number(price),
      imageUrl,
      isFeatured,
      isActive,
      lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 5),
      variants: variants.map((v) => ({
        id: v.id,
        name: v.name.trim() || 'Padrão',
        sku: v.sku.trim(),
        isActive: v.isActive,
        stockByRegion: v.stockByRegion,
      })),
    };

    setSaving(true);
    try {
      if (product) {
        await api.updateProduct(token, product.id, payload);
      } else {
        await api.createProduct(token, payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-xl font-bold text-white">
            {product ? `Editar Produto: ${product.name}` : 'Adicionar Novo Produto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto p-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Coluna Fotografia */}
            <div className="space-y-3 md:col-span-4">
              <label className="block text-xs font-medium text-[#FAFAFA]">Fotografia do produto *</label>
              <div className="flex aspect-[3/4] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/20 bg-[#08080A] p-3">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Pré-visualização do produto"
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-lg object-contain"
                  />
                ) : (
                  <div className="text-center text-xs text-[#A1A1AA]">
                    <ImagePlus className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
                    <span>Envie uma imagem PNG, JPG ou WebP</span>
                  </div>
                )}
              </div>

              <label className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#18181D] px-4 text-xs font-medium text-white transition-colors hover:border-[#DC2626]">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span>{uploading ? 'Enviando...' : 'Enviar fotografia'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Coluna Dados Principais */}
            <div className="space-y-4 md:col-span-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Nome do produto *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Ignite V400 Ice"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Categoria *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Preço (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Alerta mínimo</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={lowStockThreshold}
                      onChange={(e) => setLowStockThreshold(e.target.value)}
                      className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Descrição</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Descreva características, capacidade e diferenciais do produto"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] p-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-6 sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#FAFAFA]">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="h-4 w-4 accent-[#DC2626]"
                    />
                    <span>Exibir em Produtos em Destaque</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#FAFAFA]">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#DC2626]"
                    />
                    <span>Produto ativo na loja</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Variantes e Estoque Individual por Região */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Variantes e Estoque Regional
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  Defina cada sabor/variação e controle individualmente as quantidades disponíveis para Pernambuco.
                </p>
              </div>
              <button
                type="button"
                onClick={addVariant}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#18181D] px-3 text-xs font-medium text-white hover:border-[#DC2626]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nova variante</span>
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {variants.map((variant, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      required
                      value={variant.name}
                      onChange={(e) => updateVariantField(idx, 'name', e.target.value)}
                      placeholder="Nome da variante (ex: Watermelon Ice)"
                      className="h-10 min-w-[200px] flex-1 rounded-lg border border-white/10 bg-[#121216] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={variant.sku}
                      onChange={(e) => updateVariantField(idx, 'sku', e.target.value)}
                      placeholder="SKU (opcional)"
                      className="h-10 w-36 rounded-lg border border-white/10 bg-[#121216] px-3 font-mono text-xs text-white focus:border-[#DC2626] focus:outline-none"
                    />
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#FAFAFA]">
                      <input
                        type="checkbox"
                        checked={variant.isActive}
                        onChange={(e) => updateVariantField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 accent-[#DC2626]"
                      />
                      <span>Ativa</span>
                    </label>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        aria-label="Remover variante"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#A1A1AA] hover:border-[#DC2626]/50 hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                    {regions.map((reg) => {
                      const regStock = variant.stockByRegion[reg.id] ?? { quantity: 0, isAvailable: false };
                      return (
                        <div
                          key={reg.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#121216] px-3 py-2"
                        >
                          <div>
                            <span className="text-xs font-semibold text-white">{reg.name}</span>
                            <label className="mt-0.5 flex cursor-pointer items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                              <input
                                type="checkbox"
                                checked={regStock.isAvailable}
                                onChange={(e) =>
                                  updateVariantRegionStock(idx, reg.id, 'isAvailable', e.target.checked)
                                }
                                className="h-3.5 w-3.5 accent-[#DC2626]"
                              />
                              <span>Disponível</span>
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#A1A1AA]">Qtd:</span>
                            <input
                              type="number"
                              min="0"
                              value={regStock.quantity}
                              onChange={(e) =>
                                updateVariantRegionStock(
                                  idx,
                                  reg.id,
                                  'quantity',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="h-9 w-20 rounded-md border border-white/10 bg-[#09090B] px-2.5 text-center font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-white/10 bg-[#18181D] px-5 text-xs font-medium text-[#FAFAFA] hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex h-11 items-center gap-2 rounded-lg bg-[#DC2626] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{product ? 'Salvar alterações' : 'Cadastrar produto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
