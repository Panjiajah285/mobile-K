import { MenuItem } from '@/constants/canteenData';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface MenuItemCardProps {
  item: MenuItem;
  cartQty: number;
  primaryColor: string;
  ribbon: { label: string; bg: string } | null;
  onPressDetail: (item: MenuItem) => void;
  onLongPressInspect: (item: MenuItem) => void;
  onAdd: (item: MenuItem) => void;
  onUpdateQty: (itemId: string, nextQty: number) => void;
}

const MenuItemCardComponent: React.FC<MenuItemCardProps> = ({
  item,
  cartQty,
  primaryColor,
  ribbon,
  onPressDetail,
  onLongPressInspect,
  onAdd,
  onUpdateQty,
}) => {
  const isOutOfStock = item.stock === 0;
  const isLowStock = item.stock > 0 && item.stock <= 5;
  const imageSource = typeof item.image === 'string' ? { uri: item.image } : item.image;
  const stanLabel = item.stan.split('-')[1]?.trim() || item.stan;
  const prepLabel = item.prepTime.split(' ')[0];

  return (
    <View style={styles.foodCard}>
      {/* Foto makanan proporsional */}
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onPressDetail(item)}
        onLongPress={() => onLongPressInspect(item)}
        style={styles.foodImageContainer}>
        <Image source={imageSource} style={styles.foodImage} resizeMode="cover" />

        {ribbon && (isOutOfStock || isLowStock) && (
          <View style={[styles.foodRibbonBadge, { backgroundColor: ribbon.bg }]}>
            <Text style={styles.foodRibbonText}>{ribbon.label}</Text>
          </View>
        )}

        <View style={styles.foodRatingBadge}>
          <Text style={styles.foodRatingText}>★ {item.rating.toFixed(1)}</Text>
        </View>
      </TouchableOpacity>

      {/* Info ringkas & mudah dipindai */}
      <View style={styles.foodDetails}>
        <Text style={styles.foodMetaText} numberOfLines={1}>
          {stanLabel} · {prepLabel} mnt
        </Text>

        <TouchableOpacity onPress={() => onPressDetail(item)}>
          <Text style={styles.foodTitle} numberOfLines={2}>
            {item.name}
          </Text>
        </TouchableOpacity>

        {/* Harga + tombol pesan */}
        <View style={styles.foodFooterRow}>
          <Text style={[styles.foodPrice, { color: primaryColor }]} numberOfLines={1}>
            Rp {item.price.toLocaleString('id-ID')}
          </Text>

          {cartQty > 0 ? (
            <View style={[styles.miniStepper, { borderColor: primaryColor }]}>
              <TouchableOpacity
                onPress={() => onUpdateQty(item.id, cartQty - 1)}
                style={styles.miniStepperBtn}
                hitSlop={6}>
                <Text style={[styles.miniStepperBtnText, { color: primaryColor }]}>−</Text>
              </TouchableOpacity>
              <Text style={styles.miniStepperQty}>{cartQty}</Text>
              <TouchableOpacity
                onPress={() => onUpdateQty(item.id, cartQty + 1)}
                style={styles.miniStepperBtn}
                hitSlop={6}>
                <Text style={[styles.miniStepperBtnText, { color: primaryColor }]}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              disabled={isOutOfStock}
              onPress={() => onAdd(item)}
              style={[
                styles.miniAddBtn,
                { backgroundColor: primaryColor },
                isOutOfStock && styles.miniAddBtnDisabled,
              ]}
              hitSlop={4}>
              <Text style={styles.miniAddBtnText}>
                {isOutOfStock ? 'Habis' : '+'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

export const MenuItemCard = React.memo(MenuItemCardComponent);

const styles = StyleSheet.create({
  foodCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  foodImageContainer: {
    position: 'relative',
    width: '100%',
    height: 118,
    backgroundColor: '#f1f5f9',
  },
  foodImage: {
    width: '100%',
    height: '100%',
  },
  foodRibbonBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodRibbonText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  foodRatingBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodRatingText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  foodDetails: {
    padding: 10,
    gap: 4,
  },
  foodMetaText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  foodTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 17,
    height: 34,
  },
  foodFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  foodPrice: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
    marginRight: 6,
  },
  miniAddBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniAddBtnDisabled: {
    width: 'auto',
    paddingHorizontal: 8,
    backgroundColor: '#cbd5e1',
  },
  miniAddBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 18,
  },
  miniStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 15,
    paddingHorizontal: 6,
    height: 28,
    gap: 6,
  },
  miniStepperBtn: {
    paddingHorizontal: 2,
  },
  miniStepperBtnText: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  miniStepperQty: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
});
