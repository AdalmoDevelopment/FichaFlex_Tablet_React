// Jest transforma a CommonJS, donde import.meta no existe: se sustituye import.meta.url por su
// equivalente para que los tests puedan importar api/index.js tal cual
const importMetaUrlToCjs = ({ template }) => ({
  visitor: {
    MetaProperty(path) {
      const { parentPath } = path;
      if (parentPath.isMemberExpression() && parentPath.node.property.name === "url") {
        parentPath.replaceWith(template.expression.ast`module.require("url").pathToFileURL(__filename).href`);
      }
    },
  },
});

export default {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
  ],
  env: {
    test: { plugins: [importMetaUrlToCjs] },
  },
};
