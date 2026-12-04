import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  itemName?: string;
  itemType?: string;
  itemId?: string;
  warningText?: string;
  isDeleting?: boolean;
}

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Delete this record?',
  itemName,
  itemType = 'record',
  itemId,
  warningText = 'Are you sure you want to permanently delete this record? This action cannot be undone.',
  isDeleting = false,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#FDF2F0] text-[#B84A39] shrink-0">
            <AlertTriangle size={24} />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#2C1A12]">
              Permanently delete {itemType}?
            </h4>
            <p className="text-xs text-stone-500 leading-relaxed">{warningText}</p>
          </div>
        </div>

        {(itemName || itemId) && (
          <div className="bg-[#FAF7F2] p-3.5 rounded-xl border border-[#E6DDD0] text-xs space-y-1">
            {itemName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-400 font-bold uppercase text-[10px]">Reference</span>
                <span className="font-bold text-[#2C1A12] text-right">{itemName}</span>
              </div>
            )}
            {itemId && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-400 font-bold uppercase text-[10px]">Code</span>
                <span className="font-mono font-bold text-stone-700">{itemId}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6DDD0]">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-[#E6DDD0] hover:bg-[#F5EFE6] text-stone-700 text-xs font-bold transition-all disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl bg-[#B84A39] hover:bg-[#9E3B2C] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 size={14} />
                <span>Delete Permanently</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};
