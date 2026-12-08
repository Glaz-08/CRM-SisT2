API REST del módulo CRM (NestJS, TypeORM, PostgreSQL y EventEmitter).

```bash
npm run start:dev
```

Health: http://localhost:3000/api/health

## Pruebas

```bash
npm test              # unitarias
npm run test:e2e      # health e2e
npm run test:mutation # Stryker sobre la lógica de contratos y auth
```

El reporte de mutaciones queda en `reports/mutation/mutation.html`. La configuración
(`stryker.conf.json`) muta solo los archivos de lógica de integración y autenticación,
no DTOs ni entidades. El umbral `break` es 80: si los tests dejan de matar mutantes,
el comando falla.
