import { useState } from "react";
import { useAssets, useCreateAsset, useDeleteAsset, useUpdateAsset } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Wallet, Building, LineChart, Pencil } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const emptyAssetForm = { name: "", type: "Bank Account", value: "" };
const assetTypes = ["Bank Account", "Investment", "Real Estate", "Vehicle", "Other"];

export default function Assets() {
  const { data: assets = [], isLoading } = useAssets();
  const createMutation = useCreateAsset();
  const updateMutation = useUpdateAsset();
  const deleteMutation = useDeleteAsset();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState(emptyAssetForm);

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(emptyAssetForm);
  };

  const handleAddAsset = () => {
    if (showForm && editingId === null) {
      closeForm();
      return;
    }
    setEditingId(null);
    setFormData(emptyAssetForm);
    setShowForm(true);
  };

  const handleEditAsset = (asset: (typeof assets)[number]) => {
    setEditingId(asset.id);
    setFormData({ name: asset.name, type: asset.type, value: String(asset.value) });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      name: formData.name,
      type: formData.type,
      value: formData.value
    };

    if (editingId !== null) {
      updateMutation.mutate({ id: editingId, ...data }, {
        onSuccess: () => {
          closeForm();
          toast({ title: `Updated ${data.name}` });
        },
        onError: (err: Error) => toast({
          title: "Couldn't update asset",
          description: err.message || "Please try again",
          variant: "destructive",
        }),
      });
      return;
    }

    createMutation.mutate(data, { onSuccess: closeForm });
  };

  const getIcon = (type: string) => {
    if (type.includes("Real Estate")) return <Building className="text-blue-500" />;
    if (type.includes("Investment")) return <LineChart className="text-emerald-500" />;
    return <Wallet className="text-indigo-500" />;
  };

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Assets</h1>
          <p className="text-muted-foreground mt-1">Manage your bank accounts, investments, and properties.</p>
        </div>
        <button
          onClick={handleAddAsset}
          className="px-5 py-2.5 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus size={18} /> Add Asset
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            onSubmit={handleSubmit}
            className="glass-panel p-6 rounded-2xl overflow-hidden"
          >
            <h3 className="font-display font-bold text-lg mb-4">{editingId !== null ? "Edit Asset" : "New Asset Details"}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">Asset Name</label>
                <input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Chase Checking"
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Asset Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData(p => ({ ...p, type: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                >
                  {!assetTypes.includes(formData.type) && <option value={formData.type}>{formData.type}</option>}
                  {assetTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Value ($)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={formData.value}
                  onChange={(e) => setFormData(p => ({ ...p, value: e.target.value }))}
                  placeholder="5000.00"
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeForm}
                className="px-5 py-2.5 rounded-xl font-medium text-muted-foreground hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="px-6 py-2.5 rounded-xl font-semibold bg-foreground text-background shadow-md hover:bg-foreground/90 disabled:opacity-50 transition-colors"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "Saving..."
                  : editingId !== null ? "Save Changes" : "Save Asset"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {isLoading ? (
        <div className="h-40 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
      ) : assets.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Wallet size={32} className="text-primary" />
          </div>
          <h3 className="text-xl font-bold font-display">No assets yet</h3>
          <p className="text-muted-foreground mt-2 max-w-md">Start tracking your net worth by adding your first bank account or investment portfolio.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => (
            <div key={asset.id} className="glass-panel p-6 rounded-2xl group card-hover">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-xl bg-background shadow-sm border border-border/50 flex items-center justify-center">
                  {getIcon(asset.type)}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleEditAsset(asset)}
                    className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg opacity-100 focus-visible:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 transition-all"
                    title="Edit asset"
                    aria-label={`Edit ${asset.name}`}
                    data-testid={`button-edit-asset-${asset.id}`}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(asset.id, {
                      onSuccess: () => toast({ title: `Removed ${asset.name}` }),
                      onError: (err: any) => toast({ title: "Couldn't delete asset", description: err?.message || "Please try again", variant: "destructive" }),
                    })}
                    disabled={deleteMutation.isPending}
                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg opacity-100 focus-visible:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 transition-all"
                    title="Delete asset"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <p className="text-sm font-medium text-muted-foreground">{asset.type}</p>
              <h3 className="text-lg font-bold text-foreground truncate">{asset.name}</h3>
              <p className="text-2xl font-display font-bold mt-3">${Number(asset.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
