fn se_puede_usar(permisos: u32, escribe: bool, ring: u8) -> bool {
    if permisos % 2 == 0 {
        return false;
    }
    if escribe && permisos / 2 % 2 == 0 {
        return false;
    }
    if ring == 3 && permisos / 4 % 2 == 0 {
        return false;
    }
    true
}