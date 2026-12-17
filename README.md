# Vue Islands

A lightweight micro-frontend widget mounting utility built for embedding interactive Vue 3 components into legacy corporate web pages (PHP, ASP.NET, Java JSP).

It allows internal IT teams to selectively hydrate interactive sections across legacy internal systems (such as `absensi`, `surat_jalan`, or `lembur` portals) without refactoring whole monolithic templates.

## Features

- **DOM Target Mount**: Attach Vue components to any arbitrary DOM selector in legacy server-rendered HTML.
- **Prop Synchronization**: Automatically pass and map `data-` attributes from target HTML elements into component props.
- **Global Event Bus**: Lightweight bus wrapper enabling cross-island communication across separate widget instances.
- **Lazy Hydration Observer**: Delays widget initialization until the target element enters the viewport using `IntersectionObserver`.

## Setup & Usage

### Installation

```bash
npm install
npm run build
```

### Usage Example

In your legacy HTML template (e.g., PHP include):

```html
<!-- Legacy PHP Template -->
<div id="widget-lembur"
     data-island="LemburApproval"
     data-props-employee-id="10492"
     data-props-periode="2026-Q1">
</div>

<script src="/static/js/vue-islands.umd.js"></script>
<script>
  VueIslands.register('LemburApproval', LemburComponent);
  VueIslands.initAll({
    lazy: true
  });
</script>
```

### Architecture / Screenshots Placeholder

`[Screenshot: Vue Islands Mounting Lifecycle & Event Bus Diagram]`

## Development

```bash
# Run development server
npm run dev

# Build distribution files (ESM / UMD)
npm run build
```

## Tailwind CSS Integration

This package includes Tailwind v4 utility styles configured for scoped shadow DOM or container isolated rendering.
