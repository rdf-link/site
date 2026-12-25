FROM node:26-alpine

# Dependencies: a layer of their own, built again only when package.json
# changes. They are installed above /dist, where Node.js also looks for them,
# as mounting the site's directory there would hide them
WORKDIR /
COPY package.json .
RUN npm install --no-audit --no-fund \
 && npm cache clean --force
ENV PATH=/node_modules/.bin:$PATH

WORKDIR /dist

EXPOSE 8080

# Runs a script of package.json: start by default, or the one named, such as build
ENTRYPOINT ["node", "--run"]

CMD ["start"]
