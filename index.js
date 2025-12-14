// index.js
// Configura variables de entorno
require('dotenv').config({ silent: true });

const express = require('express');
const db = require('./models');

// Importar dependencias de autenticación
const passport      = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const { Strategy: JwtStrategy, ExtractJwt } = require('passport-jwt');
const jwt           = require('jsonwebtoken');
const bcrypt        = require('bcryptjs');


// Inicializar la aplicación Express
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());


/* ───── Estrategia Local (login) ───── */
passport.use('local',
  new LocalStrategy(
    { usernameField: 'email', passwordField: 'password', session: false },
    async (email, password, done) => {
      try {
        const user = await db.User.findOne({ where: { email } });
        if (!user) {
          return done(null, false, { message: 'Usuario no existe' });
        }

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) {
          return done(null, false, { message: 'Contraseña incorrecta' });
        }

        return done(null, user); // autenticado
      } catch (err) {
        return done(err);
      }
    }
  )
);


/* ───── Estrategia JWT (protección) ───── */
passport.use('jwt',
  new JwtStrategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET,
      session: false
    },
    async (payload, done) => {
      try {
        const user = await db.User.findByPk(payload.id);
        if (!user) return done(null, false);
        return done(null, user);
      } catch (err) {
        return done(err, false);
      }
    }
  )
);


// Ruta base
app.get('/', (req, res) => {
  res.json({ message: 'Bienvenido a la API de Hybridge Blog Posts' });
});


// POST - Crear un nuevo autor protegido
app.post(
  '/api/authors',
  passport.authenticate('jwt', { session: false }),
  async (req, res) => {
    try {
      const { name } = req.body;
      const author = await db.Author.create({ name });
      res.status(201).json(author);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);




// GET - Obtener todos los autores
app.get('/api/authors', async (req, res) => {
  const authors = await db.Author.findAll();
  res.json(authors);
});


// GET - Obtener un autor por ID
app.get('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  const author = await db.Author.findByPk(id);
  
  if (!author) {
    return res.status(404).json({ error: 'Autor no encontrado' });
  }

  res.json(author);
});


// PATCH - Actualizar un autor por ID protegido
app.patch(
  '/api/authors/:id',
  passport.authenticate('jwt', { session: false }),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { name } = req.body;

      const author = await db.Author.findByPk(id);
      if (!author) {
        return res.status(404).json({ error: 'Autor no encontrado' });
      }

      author.name = name;
      await author.save();
      res.json(author);
    } catch (e) {
      res.status(500).json({ error: 'Error al actualizar autor' });
    }
  }
);



// DELETE - Eliminar un autor por ID protegido
app.delete(
  '/api/authors/:id',
  passport.authenticate('jwt', { session: false }),
  async (req, res) => {
    try {
      const { id } = req.params;
      const author = await db.Author.findByPk(id);
      if (!author) {
        return res.status(404).json({ error: 'Autor no encontrado' });
      }

      await author.destroy();
      res.json({ message: 'Autor eliminado correctamente' });
    } catch (e) {
      res.status(500).json({ error: 'Error al eliminar autor' });
    }
  }
);



// POST - Crear una publicación
app.post('/api/posts', async (req, res) => {
  try {
    const { title, content, authorId } = req.body;
    if (!title || !content || !authorId) {
      return res.status(400).json({ error: 'title, content y authorId son obligatorios' });
    }

    const post = await db.Post.create({ title, content, authorId });
    res.status(201).json(post);
  } catch (error) {
    console.error('Error al crear publicación:', error);
    res.status(500).json({ error: 'Error al crear publicación' });
  }
});

// GET - Obtener todas las publicaciones
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await db.Post.findAll();
    res.json(posts);
  } catch (error) {
    console.error('Error al obtener publicaciones:', error);
    res.status(500).json({ error: 'Error al obtener publicaciones' });
  }
});

// GET - Obtener una publicación por ID
app.get('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const post = await db.Post.findByPk(id);

    if (!post) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }

    res.json(post);
  } catch (error) {
    console.error('Error al obtener publicación:', error);
    res.status(500).json({ error: 'Error al obtener publicación' });
  }
});

// PATCH - Actualizar una publicación por ID
app.patch('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, authorId } = req.body;

    const post = await db.Post.findByPk(id);
    if (!post) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }

    if (title !== undefined) post.title = title;
    if (content !== undefined) post.content = content;
    if (authorId !== undefined) post.authorId = authorId;

    await post.save();
    res.json(post);
  } catch (error) {
    console.error('Error al actualizar publicación:', error);
    res.status(500).json({ error: 'Error al actualizar publicación' });
  }
});

// DELETE - Eliminar una publicación por ID
app.delete('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const post = await db.Post.findByPk(id);

    if (!post) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }

    await post.destroy();
    res.json({ message: 'Publicación eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar publicación:', error);
    res.status(500).json({ error: 'Error al eliminar publicación' });
  }
});


// GET - Obtener todos los posts desde la base de datos
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await db.Post.findAll(); // SELECT * FROM "Posts";
    res.json(posts);
  } catch (error) {
    console.error('Error al obtener posts:', error);
    res.status(500).json({ error: 'Error al obtener publicaciones' });
  }
});

/** Registro */
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const hash = await bcrypt.hash(password, 10);

    const user = await db.User.create({ name, email, password: hash });

    res.status(201).json({ id: user.id, email: user.email });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/** Login → genera token */
app.post('/api/login',
  passport.authenticate('local', { session: false }),
  (req, res) => {
    const payload = { id: req.user.id };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

    res.json({ token, token_type: 'Bearer' });
  }
);


/** Ruta protegida */
app.get('/api/profile',
  passport.authenticate('jwt', { session: false }),
  (req, res) => {
    res.json({
      id: req.user.id,
      email: req.user.email,
      msg: 'Acceso concedido'
    });
  }
);


// Iniciar el servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});