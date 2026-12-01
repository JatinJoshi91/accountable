import { CircleAlert, Check } from "lucide-react";
import { toast, Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      duration={3500}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex items-center gap-2.5 rounded-[10px] bg-ink px-[18px] py-3 font-medium text-white shadow-lift text-sm",
        },
      }}
    />
  );
}

export const notify = {
  success(message: string) {
    toast(message, { icon: <Check size={16} className="text-sea-green" /> });
  },
  error(message: string) {
    toast(message, { icon: <CircleAlert size={16} className="text-raspberry" />, duration: 6000 });
  },
};
