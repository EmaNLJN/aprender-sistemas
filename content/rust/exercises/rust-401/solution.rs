use std::fmt;

struct Cosa {
    nombre: String,
    tachada: bool,
}

struct Lista {
    cosas: Vec<Cosa>,
}

impl Lista {
    fn faltan(&self) -> usize {
        self.cosas.iter().filter(|cosa| !cosa.tachada).count()
    }
}

impl fmt::Display for Lista {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        if self.cosas.is_empty() {
            return write!(f, "la lista está vacía");
        }
        for (lugar, cosa) in self.cosas.iter().enumerate() {
            let marca = if cosa.tachada { "x" } else { " " };
            writeln!(f, "{}. [{marca}] {}", lugar + 1, cosa.nombre)?;
        }
        write!(f, "faltan {} de {}", self.faltan(), self.cosas.len())
    }
}

// Ya está hecha: arma una lista con esas cosas. La usan las pruebas.
fn lista_de(cosas: &[(&str, bool)]) -> Lista {
    Lista {
        cosas: cosas.iter().map(|(nombre, tachada)| Cosa { nombre: nombre.to_string(), tachada: *tachada }).collect(),
    }
}