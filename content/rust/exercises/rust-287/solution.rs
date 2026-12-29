fn con_verde(color: u32, verde: u32) -> u32 {
    (color & !(0xFF << 8)) | (verde << 8)
}