struct Zona {
    desde: u64,
    hasta: u64,
    se_escribe: bool,
}

fn juzgar(zonas: &[Zona], direccion: u64, escribe: bool, estaba: bool) -> &'static str {
    for zona in zonas {
        if direccion >= zona.desde && direccion < zona.hasta {
            if escribe && !zona.se_escribe {
                return "cerrar";
            }
            if !estaba {
                return "traer";
            }
            return "copiar";
        }
    }
    "cerrar"
}

// Ya está hecho: lo que el kernel le prometió a un programa. El código no se escribe; los datos, sí.
fn prometido() -> Vec<Zona> {
    vec![
        Zona { desde: 1000, hasta: 2000, se_escribe: false },
        Zona { desde: 5000, hasta: 9000, se_escribe: true },
    ]
}