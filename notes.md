This is a good example of why testing only data ingestion is not enough. We must also test how imported data is classified, filtered and displayed throughout the application.



Here are examples you can use directly in `kpiGradientTheme` inside [ui-kit.tsx](file:///d:/Dhanil/Git%20Repositeries/gulmohar-analytic-dashboard/src/components/dashboard/ui-kit.tsx):

### 1. Hex Colors
```ts
footerBg: "bg-[#d9412c]",
footerBorder: "border-t border-[#f55c46]",
footerText: "text-[#ffffff]",
```

### 2. Hex with Opacity (`/20`, `/80`)
```ts
footerBg: "bg-[#000000]/15",
footerBorder: "border-t border-[#f55c46]/80",
footerText: "text-[#ffffff]/90",
```

### 3. RGB / RGBA (use underscores `_` instead of spaces in Tailwind arbitrary values)
```ts
footerBg: "bg-[rgba(0,0,0,0.18)]",
footerBorder: "border-t border-[rgb(245,92,70)]",
footerText: "text-[rgba(255,255,255,0.95)]",
```

### 4. Gradient Background (`bg-gradient-to-r` or `bg-[linear-gradient(...)]`)
```ts
bg: "bg-gradient-to-br from-[#ef4444] to-[#b91c1c]",
footerBg: "bg-gradient-to-r from-[#000000]/20 to-[#000000]/10",
```

### 5. Tailwind Built-in Palette / Theme Tokens
```ts
footerBg: "bg-black/15",
footerBorder: "border-t border-white/20",
footerText: "text-white/95",
```