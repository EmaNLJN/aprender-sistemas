use std::fmt;
use std::io::{self, BufRead, Write};

enum Orden {
    Agregar(String),
    Tachar(usize),
    Ver,
    Chau,
}

fn atender(entrada: impl BufRead, salida: &mut impl Write) -> io::Result<()> {
    let mut lista = Lista::nueva();
    for linea in entrada.lines() {
        let linea = linea?;
        match entender(&linea) {
            Ok(Orden::Agregar(nombre)) => {
                if lista.agregar(&nombre) {
                    writeln!(salida, "anotado: {nombre}")?;
                } else {
                    writeln!(salida, "ya estaba: {nombre}")?;
                }
            }
            Ok(Orden::Tachar(numero)) => match lista.tachar(numero) {
                Ok(nombre) => writeln!(salida, "tachado: {nombre}")?,
                Err(motivo) => writeln!(salida, "{motivo}")?,
            },
            Ok(Orden::Ver) => writeln!(salida, "{lista}")?,
            Ok(Orden::Chau) => {
                writeln!(salida, "¡buenas compras!")?;
                return Ok(());
            }
            Err(motivo) => writeln!(salida, "{motivo}")?,
        }
    }
    Ok(())
}

// De acá para abajo está todo lo que ya armaste.

fn entender(texto: &str) -> Result<Orden, String> {
    let texto = texto.trim();
    let (palabra, resto) = texto.split_once(' ').unwrap_or((texto, ""));
    let resto = resto.trim();
    match palabra {
        "ver" => Ok(Orden::Ver),
        "chau" => Ok(Orden::Chau),
        "agregar" if !resto.is_empty() => Ok(Orden::Agregar(resto.to_string())),
        "tachar" => match resto.parse() {
            Ok(numero) => Ok(Orden::Tachar(numero)),
            Err(_) => Err("¿qué número tacho?".to_string()),
        },
        _ => Err(format!("no entiendo: {texto}")),
    }
}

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

    fn tachar(&mut self, numero: usize) -> Result<String, String> {
        if numero == 0 || numero > self.cosas.len() {
            return Err(format!("no hay una {numero}"));
        }
        let cosa = &mut self.cosas[numero - 1];
        cosa.tachada = true;
        Ok(cosa.nombre.clone())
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

// Ya está hecha: una charla entera, escrita de antemano. La usan las pruebas.
fn charla(entrada: &str) -> String {
    let mut pantalla = vec![];
    atender(entrada.as_bytes(), &mut pantalla).unwrap();
    String::from_utf8(pantalla).unwrap()
}