import { createApp, defineComponent, h, ref, type App, type Component } from 'vue';

export interface IslandConfig {
  containerSelector?: string;
  componentName: string;
  props: Record<string, any>;
  lazy: boolean;
}

export interface IslandInstance {
  app: App;
  targetNode: HTMLElement;
  props: Record<string, any>;
}

export interface IslandEvent {
  topic: string;
  origin: string;
  payload: any;
}

const widgetRegistry = new Map<string, Component>();
const activeInstances: IslandInstance[] = [];
const busListeners = new Map<string, Set<(payload: any) => void>>();

export function useIslandBus() {
  const emit = (event: string, payload: any) => {
    const handlers = busListeners.get(event);
    if (handlers) {
      handlers.forEach((fn) => fn(payload));
    }
  };

  const on = (event: string, fn: Function) => {
    if (!busListeners.has(event)) {
      busListeners.set(event, new Set());
    }
    busListeners.get(event)!.add(fn as (payload: any) => void);
  };

  return { emit, on };
}

export function parseElementProps(element: HTMLElement): Record<string, any> {
  const props: Record<string, any> = {};
  const attrs = element.attributes;

  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs[i];
    if (attr.name.startsWith('data-prop-')) {
      const rawPropName = attr.name.slice(10);
      const camelPropName = rawPropName.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

      let val: any = attr.value;
      if (val === 'true') {
        val = true;
      } else if (val === 'false') {
        val = false;
      } else if (!isNaN(Number(val)) && val.trim() !== '') {
        val = Number(val);
      } else {
        try {
          val = JSON.parse(val);
        } catch {
          // keep as string
        }
      }
      props[camelPropName] = val;
    }
  }
  return props;
}

export function observeIslandHydration(element: HTMLElement, onVisible: () => void): void {
  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          onVisible();
        }
      });
    }, { threshold: 0.15 });
    observer.observe(element);
  } else {
    onVisible();
  }
}

export function registerWidget(name: string, component: Component): void {
  widgetRegistry.set(name, component);
}

export function mountIslands(container?: HTMLElement | Document): void {
  const root = container || document;
  const elements = Array.from(root.querySelectorAll<HTMLElement>('.vue-island'));

  elements.forEach((element) => {
    if (element.dataset.mounted === 'true' || element.dataset.observing === 'true') return;

    const widgetName = element.dataset.widget;
    if (!widgetName || !widgetRegistry.has(widgetName)) {
      return;
    }

    const component = widgetRegistry.get(widgetName)!;
    const props = parseElementProps(element);
    const isLazy = element.dataset.lazy === 'true';

    const hydrate = () => {
      if (element.dataset.mounted === 'true') return;
      element.dataset.mounted = 'true';
      element.innerHTML = '';

      const app = createApp(component, props);
      app.mount(element);

      activeInstances.push({
        app,
        targetNode: element,
        props
      });
    };

    if (isLazy) {
      element.dataset.observing = 'true';
      observeIslandHydration(element, hydrate);
    } else {
      hydrate();
    }
  });
}

// Inline HR & Keuangan Widgets
const SisaCutiWidget = defineComponent({
  name: 'SisaCuti',
  props: {
    karyawanId: { type: String, default: '-' },
    namaKaryawan: { type: String, default: '-' },
    cutiTahunan: { type: Number, default: 12 },
    cutiTerpakai: { type: Number, default: 0 },
    cutiBersama: { type: Number, default: 0 }
  },
  setup(props) {
    const bus = useIslandBus();
    const extraTaken = ref(0);
    const notifMsg = ref('');

    const calcRemaining = () => {
      return props.cutiTahunan - props.cutiTerpakai - props.cutiBersama - extraTaken.value;
    };

    const ambilCutiSimulasi = () => {
      const sisa = calcRemaining();
      if (sisa <= 0) {
        notifMsg.value = 'Jatah cuti tahunan telah habis.';
        return;
      }
      extraTaken.value += 1;
      notifMsg.value = `Pengajuan 1 hari cuti untuk ${props.namaKaryawan} berhasil disimulasikan.`;
      bus.emit('cuti:diambil', { karyawanId: props.karyawanId, sisa: calcRemaining() });
    };

    bus.on('lembur:approved', (data: any) => {
      notifMsg.value = `Info SIMHR: Lembur ${data.nama} disetujui SPV.`;
    });

    return () => {
      const sisa = calcRemaining();
      return h('div', { class: 'bg-emerald-50/70 p-4 rounded-lg border border-emerald-200 space-y-3' }, [
        h('div', { class: 'flex justify-between items-center border-b border-emerald-100 pb-2' }, [
          h('div', [
            h('h4', { class: 'font-semibold text-emerald-900 text-sm' }, props.namaKaryawan),
            h('p', { class: 'text-xs text-emerald-700' }, `NIK: ${props.karyawanId}`)
          ]),
          h('span', { class: 'px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-200 text-emerald-900' }, `Sisa: ${sisa} Hari`)
        ]),
        h('div', { class: 'grid grid-cols-3 gap-2 text-center text-xs' }, [
          h('div', { class: 'bg-white p-2 rounded shadow-xs border border-gray-100' }, [
            h('span', { class: 'block text-gray-400 text-[10px]' }, 'Hak Cuti'),
            h('strong', { class: 'text-gray-700 text-sm' }, props.cutiTahunan)
          ]),
          h('div', { class: 'bg-white p-2 rounded shadow-xs border border-gray-100' }, [
            h('span', { class: 'block text-gray-400 text-[10px]' }, 'Terpakai'),
            h('strong', { class: 'text-amber-600 text-sm' }, props.cutiTerpakai + extraTaken.value)
          ]),
          h('div', { class: 'bg-white p-2 rounded shadow-xs border border-gray-100' }, [
            h('span', { class: 'block text-gray-400 text-[10px]' }, 'Cuti Bersama'),
            h('strong', { class: 'text-gray-700 text-sm' }, props.cutiBersama)
          ])
        ]),
        notifMsg.value ? h('div', { class: 'text-xs bg-emerald-100 text-emerald-800 p-2 rounded border border-emerald-200' }, notifMsg.value) : null,
        h('button', {
          onClick: ambilCutiSimulasi,
          class: 'w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded transition shadow-xs cursor-pointer'
        }, 'Simulasi Ambil Cuti (1 Hari)')
      ]);
    };
  }
});

const PersetujuanLemburWidget = defineComponent({
  name: 'PersetujuanLembur',
  props: {
    spvId: { type: String, default: '-' },
    departemen: { type: String, default: '-' }
  },
  setup(props) {
    const bus = useIslandBus();
    const daftarLembur = ref([
      { id: 201, nama: 'Budi Santoso', jam: 3, alasan: 'Migrasi database PPh21 & absensi', status: 'Pending' },
      { id: 202, nama: 'Siti Aminah', jam: 2, alasan: 'Closing audit saldo keuangan internal', status: 'Pending' }
    ]);
    const statusLog = ref('');

    const setuju = (id: number) => {
      const item = daftarLembur.value.find((l) => l.id === id);
      if (item) {
        item.status = 'Disetujui';
        statusLog.value = `Pengajuan lembur ${item.nama} disetujui.`;
        bus.emit('lembur:approved', { id: item.id, nama: item.nama, spvId: props.spvId });
      }
    };

    const tolak = (id: number) => {
      const item = daftarLembur.value.find((l) => l.id === id);
      if (item) {
        item.status = 'Ditolak';
        statusLog.value = `Pengajuan lembur ${item.nama} ditolak.`;
        bus.emit('lembur:rejected', { id: item.id, nama: item.nama });
      }
    };

    bus.on('cuti:diambil', (data: any) => {
      statusLog.value = `Bus Event: Karyawan ${data.karyawanId} mengambil cuti (Sisa: ${data.sisa}).`;
    });

    return () => {
      return h('div', { class: 'bg-blue-50/70 p-4 rounded-lg border border-blue-200 space-y-3' }, [
        h('div', { class: 'flex justify-between items-center border-b border-blue-100 pb-2' }, [
          h('div', [
            h('h4', { class: 'font-semibold text-blue-900 text-sm' }, `SPV Approval: ${props.spvId}`),
            h('p', { class: 'text-xs text-blue-700' }, `Divisi: ${props.departemen}`)
          ]),
          h('span', { class: 'px-2 py-0.5 text-xs font-semibold rounded bg-blue-200 text-blue-900' }, 'Interactive Island')
        ]),
        h('div', { class: 'space-y-2' }, daftarLembur.value.map((item) => {
          return h('div', { key: item.id, class: 'bg-white p-3 rounded border border-gray-200 text-xs flex justify-between items-center shadow-xs' }, [
            h('div', [
              h('p', { class: 'font-bold text-gray-800' }, `${item.nama} (${item.jam} Jam)`),
              h('p', { class: 'text-gray-500 text-[11px]' }, item.alasan)
            ]),
            h('div', { class: 'flex items-center space-x-1' }, [
              item.status === 'Pending' ? [
                h('button', {
                  onClick: () => setuju(item.id),
                  class: 'px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-medium cursor-pointer'
                }, 'Setuju'),
                h('button', {
                  onClick: () => tolak(item.id),
                  class: 'px-2 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded text-[11px] font-medium cursor-pointer'
                }, 'Tolak')
              ] : [
                h('span', {
                  class: `px-2 py-0.5 rounded font-bold text-[11px] ${item.status === 'Disetujui' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`
                }, item.status)
              ]
            ])
          ]);
        })),
        statusLog.value ? h('div', { class: 'text-xs bg-blue-100 text-blue-800 p-2 rounded border border-blue-200' }, statusLog.value) : null
      ]);
    };
  }
});

// Registration
registerWidget('SisaCuti', SisaCutiWidget);
registerWidget('PersetujuanLembur', PersetujuanLemburWidget);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => mountIslands());
} else {
  mountIslands();
}
