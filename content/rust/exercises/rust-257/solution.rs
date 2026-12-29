const FIRMA: u32 = 0x1BADB002;

fn buscar_marca(archivo: &[u32]) -> Option<usize> {
    let mut i = 0;
    while i + 2 < archivo.len() {
        let suma = archivo[i].wrapping_add(archivo[i + 1]).wrapping_add(archivo[i + 2]);
        if archivo[i] == FIRMA && suma == 0 {
            return Some(i);
        }
        i = i + 1;
    }
    None
}