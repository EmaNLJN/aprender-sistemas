struct Terreno {
    desde: u32,
    largo: u32,
    se_escribe: bool,
}

fn direccion_real(terreno: &Terreno, lugar: u32, escribe: bool) -> Option<u32> {
    if lugar >= terreno.largo {
        return None;
    }
    if escribe && !terreno.se_escribe {
        return None;
    }
    Some(terreno.desde + lugar)
}