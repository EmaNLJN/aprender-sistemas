struct Cosa {
    nombre: String,
    tachada: bool,
}

struct Lista {
    cosas: Vec<Cosa>,
}

impl Lista {
    fn nueva() -> Lista {
        Lista { cosas: vec![] }
    }

    fn agregar(&mut self, nombre: &str) -> bool {
        for cosa in &mut self.cosas {
            if cosa.nombre.to_lowercase() == nombre.to_lowercase() {
                if cosa.tachada {
                    cosa.tachada = false;
                    return true;
                }
                return false;
            }
        }
        self.cosas.push(Cosa { nombre: nombre.to_string(), tachada: false });
        true
    }

    fn faltan(&self) -> usize {
        self.cosas.iter().filter(|cosa| !cosa.tachada).count()
    }
}