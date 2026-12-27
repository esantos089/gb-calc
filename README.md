# GB Calculator

Calculadora de tiro para GunBound: ângulo, força e trajetória para 18 mobiles, com vento, mapas e indicação do tiro mais seguro.

Site estático, sem etapa de build. Para abrir no computador:

```
python3 -m http.server 8000
```

Depois, acesse http://localhost:8000.

- `index.html`: página, cálculo e visual
- `maps/`: fundos e `chao.json`, com o contorno do terreno
- `mobiles/`: imagens dos mobiles
- `middleware.js`: pede senha antes de servir qualquer arquivo

## Senhas

Ficam na Vercel, em Settings, Environment Variables, e nunca neste repositório:

- `SENHAS`: lista separada por vírgula
- `SEGREDO`: texto longo e aleatório que assina o cookie

Depois de mudar uma delas, faça um novo deploy.
